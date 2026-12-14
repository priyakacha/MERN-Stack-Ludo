# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Ludo game modes

The default web mode uses the Node backend at `http://localhost:5000/api`.
Start it from the project root with `npm --prefix backend run dev`, then
run `npm --prefix frontend run dev` in a second terminal.

For the offline development mode, run only:

```sh
VITE_GAME_MODE=local npm --prefix frontend run dev
```

Open the URL printed by Vite. This mode runs all game commands in the browser
and needs no backend or internet connection. To make a standalone frontend
build with the same mode, run `VITE_GAME_MODE=local npm --prefix frontend run build`
and serve the resulting `frontend/dist` directory. The regular build remains
in HTTP mode when the variable is unset.

**Offline mode saves one active match in IndexedDB.** Reopening the game at
the same address in the same browser profile restores the last committed
roll or move. Completed matches reopen on Final Results until you leave that
screen. Discarding a match removes its offline save.

Offline saves are specific to the browser profile and site address, including
the port. Clearing site data or closing a private browsing session can remove
them. If browser storage is unavailable, the game reports an error and keeps
the last valid save. Existing HTTP saves and their resume reference are separate.

## Android with Capacitor

The native project is at `frontend/android`. It uses app name **Ludo**,
application ID `com.ludoboard.game`, and portrait orientation.

From the repository root, use:

```sh
npm --prefix frontend run android:sync
cd frontend/android
./gradlew :app:assembleDebug
```

For the Gradle step, point `JAVA_HOME` at a JDK 21 installation and
`ANDROID_HOME` at an Android SDK with Platform 36. A first native build may
need network access to retrieve Gradle, Android Build Tools, and Maven
dependencies. Once synced, the Android project can also be opened in Android Studio.

The Android Vite mode always selects the local game client and writes to
`dist-android`. Capacitor embeds that directory and serves it inside the
WebView at `https://ludo.invalid`, an internal asset origin. The app needs
no running server and requests no Android Internet permission.
The regular web build is separate and continues to default to HTTP.

The Android project targets API 36, supports API 24 and later, and requires
an up-to-date Android WebView (Chromium 120 or later). The packaged game uses
IndexedDB for offline saves and the same bundled music and Web Audio
effects as the web game. Keep the WebView origin stable across app updates
so saved matches remain available. Android app data and browser saves are
separate.
