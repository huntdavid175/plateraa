# Windows app (`@brixx/desktop`)

Brixx for Windows: the counter app (`apps/mobile`) built for the web and run in Electron 45, for a touchscreen POS terminal or a laptop (14 Dec, user request: both, so touch and keyboard). It's **one set of screens**: a change to the tablet reaches Windows at the next `package:win`. Don't fork screens into this package; where Windows needs something else, give the tablet's file a `.web.ts` twin (below).

## Running it

- `pnpm --filter @brixx/desktop start`: compiles the main process and opens the window on the tablet app's last web build (`apps/mobile/dist`). Rebuild that first with `pnpm --filter @brixx/mobile export:web` after changing the counter.
- Against Metro instead, so changes show on reload: `pnpm --filter @brixx/mobile exec expo start --web` in one terminal, then `$env:BRIXX_DEV_SERVER='http://localhost:8081'; pnpm --filter @brixx/desktop start`. Never used by the installed app.
- `BRIXX_API_URL=http://localhost:3000` points it at the laptop's API; the default is Render.
- In development, Ctrl+Shift+I opens DevTools. F11 is full screen; Ctrl + / Ctrl − / Ctrl 0 zoom the counter (Chromium remembers the zoom).
- **The installer:** `pnpm --filter @brixx/desktop package:win` exports the web build, compiles, and runs electron-builder (`electron-builder.yml`): `release/Brixx Setup <version>.exe`, a one-click install per Windows user with a desktop shortcut. The web build is packed as `resources/counter`. Not code-signed yet, so SmartScreen warns. The version is `version` in `package.json`.
- CI only typechecks and compiles it (`ELECTRON_SKIP_BINARY_DOWNLOAD` in the workflow); nothing runs Electron there.

## How it's put together

- `src/main.ts`: one window (opens maximized, at least 960×600, no menu bar), one copy at a time (two would share the database and sync the same changes twice), the chime allowed to play before anyone touches the screen, every permission refused, and links elsewhere opened in the browser.
- `src/protocol.ts`: the `app://brixx` scheme. It serves the web build (any address that isn't a file gets `index.html`, so the counter's screens reload in place) and passes `/api/…` on to the API.
  - **Calls go out with Node's plain `http`/`https`, on purpose.** Electron's `net.fetch` and Node's `fetch` both add `Sec-Fetch-Mode`, and with that (or a cookie, an `Origin` or a `Referer`) the API's sign-in (Better Auth) demands a trusted origin and answers "Missing or null Origin". Passed on bare, a call looks like the tablet's, so `TRUSTED_ORIGINS` on Render needs no Windows entry. It asks for no compression (`accept-encoding: identity`) and waits 70 s, as the counter does for the API waking up.
  - Answers carry CORS headers only for the Metro case (the page on another origin); no cookies are used anywhere.
- `src/database.ts`: the counter's SQLite files (`brixx.sqlite`, and `spike.sqlite` for Tablet check) with Node's built-in SQLite (`node:sqlite`, inside Electron: nothing native to rebuild), WAL mode, one statement per call. The counter's own `Database` (`apps/mobile/src/offline/sql.ts`) keeps statements in order and runs transactions.
- `src/secrets.ts`: what the tablet keeps in Android's secure store (the device token and details), encrypted with Windows' key for the Windows user (`safeStorage`, async API: the sync one goes in Electron 46) in `secrets.json`, each value encrypted. Keys must look like `brixx.…`.
- `src/origin.ts`: only the counter's own page may use the database and the saved details. Compare scheme and host, not `URL.origin`: Node gives `app:` URLs the origin "null".
- `src/preload.ts`: hands the page `window.brixxDesktop`. It runs sandboxed and can't load our other files, so the IPC channel names are written out in it and in the main process. Its shape is `DesktopBridge` in `apps/mobile/src/desktop/bridge.ts`; `src/bridge.check.ts` (typecheck only, left out of the build) fails if the two drift apart.
- Data lives in `%APPDATA%\Brixx` (`productName`): `brixx.sqlite`, `secrets.json`, and Chromium's own folders. Uninstalling keeps it; deleting the folder sets the machine up afresh.

## The counter's Windows twins (in `apps/mobile`)

Metro picks `name.web.ts` over `name.ts` for the web build, so the tablet's code imports the plain name and Windows gets its own version:

- `src/offline/local-driver.web.ts`: the database, through the bridge (`local-driver.ts` is op-sqlite).
- `modules/brixx-crypto/src/BrixxCryptoModule.web.ts`: the offline PIN check with Web Crypto PBKDF2 (`src/desktop/verify-pin.test.ts` checks it against verifiers made as the server makes them).
- `modules/escpos-bt/src/EscPosBluetoothModule.web.ts`: no printing yet; answers as a tablet with Bluetooth off.
- `src/tablet/credentials.web.ts` (bridge secrets), `src/ui/appearance.web.ts` (`localStorage`), `src/ui/chime.web.ts` (the page's own audio), `src/config.web.ts` (the API through `app://brixx`) and `src/tablet/device-info.web.ts` (registers as e.g. "Windows 10.0.26300").
- **Anything new that uses a native module needs a twin**, or the web bundle fails to load as a whole: Expo Router bundles every screen together. Check with `pnpm --filter @brixx/mobile export:web` and `start`.

## Still to do

In `plan.md`, Later releases, Windows app: trying it against a real business, keyboard use (amounts, PIN, Enter, Esc) and the layout from 1280×720 up, updates without reinstalling, code signing, and USB or network receipt printers.
