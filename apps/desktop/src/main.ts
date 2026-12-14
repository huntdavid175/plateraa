import { app, BrowserWindow, ipcMain, session, shell } from 'electron';
import os from 'node:os';
import path from 'node:path';
import { handleDatabase } from './database';
import { APP_ORIGIN, DEV_SERVER, isCounterUrl } from './origin';
import { handleScheme, registerScheme } from './protocol';
import { handleSecrets } from './secrets';

/**
 * Brixx for Windows: the counter app (apps/mobile, built for the web) in one window. One copy
 * runs at a time, since two would share one database and sync the same changes twice.
 */

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  start();
}

function start() {
  registerScheme();
  // The new-order chime must ring even before anyone has touched the screen.
  app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
  app.setAppUserModelId('com.brixx.pos');

  let window: BrowserWindow | null = null;

  app.on('second-instance', () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });

  ipcMain.on('brixx:info', (event) => {
    event.returnValue = {
      apiUrl: APP_ORIGIN,
      platform: `Windows ${os.release()}`,
      appVersion: app.getVersion(),
    };
  });

  app.whenReady().then(() => {
    handleScheme();
    handleDatabase();
    handleSecrets();
    // The counter asks for nothing: no camera, microphone, location or notifications.
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, allow) =>
      allow(false),
    );
    window = openWindow();
  });

  app.on('window-all-closed', () => app.quit());
}

function openWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    show: false,
    title: 'Brixx',
    backgroundColor: '#F6F5F3',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  window.removeMenu();
  window.once('ready-to-show', () => {
    window.maximize();
    window.show();
  });

  // The counter stays the counter: links elsewhere open in the browser.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => {
    if (!isCounterUrl(url)) event.preventDefault();
  });

  window.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      window.setFullScreen(!window.isFullScreen());
      event.preventDefault();
    } else if (!app.isPackaged && input.control && input.shift && input.key === 'I') {
      window.webContents.toggleDevTools();
      event.preventDefault();
    } else if (input.control && (input.key === '=' || input.key === '+')) {
      zoom(window, 0.5);
      event.preventDefault();
    } else if (input.control && input.key === '-') {
      zoom(window, -0.5);
      event.preventDefault();
    } else if (input.control && input.key === '0') {
      window.webContents.setZoomLevel(0);
      event.preventDefault();
    }
  });

  void window.loadURL(DEV_SERVER ?? `${APP_ORIGIN}/`);
  return window;
}

/** Ctrl + and Ctrl − make the whole counter bigger or smaller, for the screen it's on. */
function zoom(window: BrowserWindow, step: number) {
  const level = window.webContents.getZoomLevel() + step;
  window.webContents.setZoomLevel(Math.min(3, Math.max(-2, level)));
}
