/**
 * The Windows app's twin of the Kotlin module: the same check with the browser's Web Crypto.
 * A verifier is `pbkdf2-sha256$<iterations>$<salt b64url>$<hash b64url>`, as the server makes it
 * (`createPinVerifier` in apps/api/src/auth/secrets.ts).
 */

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Compares every byte whatever it finds, so the time taken says nothing about the PIN. */
function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i]! ^ b[i]!;
  return difference === 0;
}

async function verifyPinAsync(verifier: string, pin: string): Promise<boolean> {
  const [scheme, rounds, salt, hash] = verifier.split('$');
  const iterations = Number(rounds);
  if (scheme !== 'pbkdf2-sha256' || !Number.isInteger(iterations) || iterations < 1) return false;
  if (!salt || !hash) return false;
  const expected = fromBase64Url(hash);
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64Url(salt), iterations },
    key,
    expected.length * 8,
  );
  return sameBytes(new Uint8Array(derived), expected);
}

export default { verifyPinAsync };
