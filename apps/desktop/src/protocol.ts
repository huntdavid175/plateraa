import { app, net, protocol } from 'electron';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';

/**
 * `app://brixx` serves the counter (the tablet app's web build) and passes `/api/…` calls on to
 * the Brixx API. Passed on from here, a call carries no browser origin, as the tablet's don't,
 * so the API needs no change for the Windows app.
 */

/** The API the counter talks to. `BRIXX_API_URL` points a development copy at the laptop. */
export const API_URL = (process.env.BRIXX_API_URL ?? 'https://plateraa-api.onrender.com').replace(
  /\/$/,
  '',
);

/** The tablet app's web build: packed beside the app, or straight from apps/mobile while developing. */
const counterFiles = () =>
  app.isPackaged
    ? path.join(process.resourcesPath, 'counter')
    : path.resolve(__dirname, '../../mobile/dist');

export function registerScheme() {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'app',
      privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
    },
  ]);
}

/**
 * While developing, the page comes from Metro on another origin, so the API's answers carry
 * CORS headers too. They allow nothing beyond what the page already does: no cookies are used.
 */
function corsHeaders(request: Request): Record<string, string> {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE',
    'access-control-allow-headers': request.headers.get('access-control-request-headers') ?? '*',
    'access-control-expose-headers': 'set-auth-token',
    'access-control-max-age': '600',
  };
}

async function passOn(request: Request, url: URL): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }
  // What makes a call look like a browser's: with these, the API's sign-in (Better Auth) demands
  // a trusted origin. The tablet sends none of them, and neither does the Windows app.
  const headers: Record<string, string> = { 'accept-encoding': 'identity' };
  for (const [name, value] of request.headers) {
    if (!/^(origin|referer|host|cookie|sec-|accept-encoding)/i.test(name)) headers[name] = value;
  }
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const body = hasBody ? Buffer.from(await request.arrayBuffer()) : undefined;
  const answer = await send(
    new URL(API_URL + url.pathname + url.search),
    request.method,
    headers,
    body,
  );
  for (const [name, value] of Object.entries(corsHeaders(request))) answer.headers.set(name, value);
  return answer;
}

/** Answers that may not carry a body. */
const NO_BODY = new Set([101, 204, 205, 304]);
/** As long as the counter itself waits for the slowest call (the API waking up on Render). */
const TIMEOUT_MS = 70_000;

/**
 * One call to the API with Node's plain http(s), which adds no headers of its own. Electron's
 * net.fetch and Node's fetch both add `Sec-Fetch-Mode`, as the fetch standard says a browser must.
 */
function send(
  target: URL,
  method: string,
  headers: Record<string, string>,
  body: Buffer | undefined,
): Promise<Response> {
  const client = target.protocol === 'http:' ? http : https;
  return new Promise((resolve, reject) => {
    const outgoing = client.request(target, { method, headers }, (incoming) => {
      const answerHeaders = new Headers();
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (value === undefined) continue;
        for (const one of Array.isArray(value) ? value : [value]) answerHeaders.append(name, one);
      }
      const status = incoming.statusCode ?? 502;
      const stream = NO_BODY.has(status)
        ? null
        : (Readable.toWeb(incoming) as ReadableStream<Uint8Array>);
      if (!stream) incoming.resume();
      resolve(
        new Response(stream, {
          status,
          statusText: incoming.statusMessage,
          headers: answerHeaders,
        }),
      );
    });
    outgoing.setTimeout(TIMEOUT_MS, () => outgoing.destroy(new Error('The API took too long')));
    outgoing.on('error', reject);
    outgoing.end(body);
  });
}

async function isFile(file: string) {
  try {
    return (await stat(file)).isFile();
  } catch {
    return false;
  }
}

/** A file of the counter, or its page for any other address (the counter's own screens). */
async function serveCounter(url: URL): Promise<Response> {
  const root = counterFiles();
  const wanted = path.resolve(root, `.${decodeURIComponent(url.pathname)}`);
  const inside = path.relative(root, wanted);
  if (inside.startsWith('..') || path.isAbsolute(inside)) {
    return new Response('Not found', { status: 404 });
  }
  const file = inside && (await isFile(wanted)) ? wanted : path.join(root, 'index.html');
  return net.fetch(pathToFileURL(file).toString());
}

export function handleScheme() {
  protocol.handle('app', (request) => {
    const url = new URL(request.url);
    if (url.host !== 'brixx') return new Response('Not found', { status: 404 });
    if (url.pathname.startsWith('/api/')) return passOn(request, url);
    return serveCounter(url);
  });
}
