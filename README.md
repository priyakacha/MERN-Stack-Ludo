# Ludo Game

Ludo Game is a polished React/Vite board game with a Node/Express web backend, an offline browser mode, and a Capacitor Android wrapper. It supports pass-and-play matches for two to four players, with optional bot opponents and persistent game restoration.

## 1. Project Introduction

### Objective

Move all four of your tokens from the yard, around the outer track, through your matching home lane, and into the center finish. The first player to complete all four tokens wins. In the default game flow, the remaining players continue to be ranked after the first player finishes.

### Supported game modes

- **Web/backend mode** — the default Vite build uses the React frontend and the Node/Express backend at `http://localhost:5000`. Match files are stored by the backend and can survive a backend restart.
- **Offline browser mode** — setting `VITE_GAME_MODE=local` runs the same game engine in the browser and stores one active match in IndexedDB. It does not need the backend or an internet connection.
- **Android mode** — the Capacitor Android build forces the offline game client, so the packaged app runs without a separate server.
- **Player configurations** — 2, 3, or 4 seats; every match has at least one human player, and any remaining seats can be controlled by bots. Human players share the same screen for pass-and-play.

The current project does not expose online multiplayer between separate browsers or devices. The backend provides the HTTP game API used by the local frontend session.

## 2. Screenshots

The available captures are preserved in the existing `Screenshort/` directory. They are shown below in the order a player encounters the main screens. No winner screen is included because one has not been captured.

### 1. Main Menu

The opening screen provides access to a new game, settings, and exit controls.

<p><img src="Screenshort/main-menu.png" alt="Ludo main menu with Play, Exit, and Settings controls" width="100%"></p>

### 2. Player Setup

The setup flow lets players choose the seat count, human/bot combination, and character assignments.

#### Player count — `player-setup.png`

Choose a two-, three-, or four-player match.

<p><img src="Screenshort/player-setup.png" alt="Player setup screen showing options for two, three, or four players" width="100%"></p>

#### Human and bot combination — `player-setup 2.png`

Choose how many seats are controlled by humans and how many are controlled by bots.

<p><img src="Screenshort/player-setup%202.png" alt="Player setup screen showing human and bot combinations" width="100%"></p>

#### Character selection — `player-setup 3.png`

Assign unique character tokens to the human players before starting the match.

<p><img src="Screenshort/player-setup%203.png" alt="Player setup screen showing character selection for human players and bot assignment" width="100%"></p>

### 3. Game Board

The board view shows the active player seats, token yards, colored routes, safe-square markers, center finish, and die control.

<p><img src="Screenshort/game-board.png" alt="Ludo game board with player cards, token yards, colored routes, safe squares, and die" width="100%"></p>

### 4. Active Gameplay

The gameplay view shows a live turn with the current player, board state, player cards, and roll instruction.

<p><img src="Screenshort/gameplay.png" alt="Active Ludo gameplay screen showing the current turn, board, die, and player cards" width="100%"></p>

### 5. Settings

The settings dialog controls background music and the master volume level.

<p><img src="Screenshort/settings.png" alt="Ludo Settings dialog with background music toggle and master volume slider" width="100%"></p>

## 3. Features

- Select 2, 3, or 4 players.
- Choose a human/bot combination with at least one human player.
- Select unique character tokens: Iron Man, Captain America, Black Panther, and Vision.
- Play with four tokens per player on a 15 × 15 board.
- Roll a six-sided die with dice animation, music, and synthesized gameplay sound cues.
- Highlight legal token moves after a roll.
- Release a token from the yard on a six.
- Move tokens around the shared outer track and into their own home lane.
- Mark eight board coordinates as safe squares; opponents cannot be captured there.
- Capture every opponent token occupying the same unsafe landing coordinate and return those tokens to their yard.
- Keep the current player’s turn after a non-completing six.
- Cancel the third consecutive six, pass the turn, and leave the board unchanged for that roll.
- Pass the turn automatically when a roll has no legal move.
- Let bots roll and choose moves automatically, with a retry action if a bot request fails.
- Require an exact roll to enter the center finish; tokens cannot overshoot.
- Detect a completed player, assign rankings, show the winner, and render a Final Results screen.
- Save and restore progress in backend files or browser IndexedDB, depending on the selected mode.
- Provide background music and master-volume controls in the Settings dialog.
- Package the offline build as an Android application through Capacitor.

## 4. Getting Started

### System requirements

- Fedora Linux or another desktop operating system.
- Node.js **22.12 or newer**. The checked-in Vite version requires Node 20.19+ or 22.12+, and the Capacitor CLI requires Node 22+.
- npm **10.5 or newer** is recommended for the checked-in Capacitor toolchain.
- A modern browser with IndexedDB, Web Audio, and Web Animations support. Chromium-based browsers are the best-supported target for the packaged Android WebView.
- For Android builds: a JDK 21 installation, Android SDK Platform 36, and an Android WebView/Chromium version 120 or newer.

### Install software on Fedora Linux

If Node.js and npm are not already installed:

```bash
sudo dnf install nodejs npm
node --version
npm --version
```

If the Fedora repositories provide a Node.js release older than 22.12, install a compatible Node.js release through your preferred version manager before continuing.

For the optional Android build, install a JDK and configure the Android SDK installed by Android Studio or the Android command-line tools:

```bash
sudo dnf install java-21-openjdk-devel
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk
export ANDROID_HOME=/path/to/Android/Sdk
```

Make sure Android SDK Platform 36 is installed before running the Gradle build.

### Clone the repository

```bash
git clone https://github.com/priyakacha/MERN-Stack-Ludo.git
cd MERN-Stack-Ludo
```

### Install dependencies

The frontend and backend have separate lockfiles and dependency trees. Install both from the repository root:

```bash
npm --prefix backend ci
npm --prefix frontend ci
```

The root `package.json` does not provide the application start command; the web app is started from the `frontend` package and the API from the `backend` package.

### Start the default web application

Copy the backend environment example if you need to change the default port or allowed frontend origin:

```bash
cp backend/.env.example backend/.env
```

Start the backend in one terminal:

```bash
npm --prefix backend run dev
```

The backend listens on `http://localhost:5000` by default. In a second terminal, start Vite:

```bash
npm --prefix frontend run dev
```

Open the URL printed by Vite, normally:

```text
http://localhost:5173
```

The backend health endpoint is available at `http://localhost:5000/api/health`.

For a non-watching backend process, use `npm --prefix backend start` instead of the `dev` command.

### Start offline browser mode

Offline mode runs the shared engine in the browser and does not require the backend terminal:

```bash
VITE_GAME_MODE=local npm --prefix frontend run dev
```

Use the URL printed by Vite. To build the same mode for static hosting:

```bash
VITE_GAME_MODE=local npm --prefix frontend run build
npm --prefix frontend run preview
```

The normal `npm --prefix frontend run build` command produces the default HTTP/backend build because `VITE_GAME_MODE` is unset.

### Optional Android build

The Android project is already present under `frontend/android`:

```bash
npm --prefix frontend run android:sync
cd frontend/android
./gradlew :app:assembleDebug
```

The sync command builds the local-mode frontend into `frontend/dist-android` and copies it into the Capacitor project. The resulting Android application uses app ID `com.ludoboard.game`, serves the bundled game from the `ludo.invalid` WebView origin, and does not need the Node backend.

### Useful checks

```bash
npm --prefix backend test
npm --prefix frontend run lint
npm --prefix frontend run build
```

## 5. How to Play

1. Select **Play** from the main menu.
2. Choose **2 Players**, **3 Players**, or **4 Players**.
3. Choose how many seats are human-controlled. The remaining seats become bots.
4. Select one unique character for each human seat. Bot seats are assigned from the remaining characters automatically.
5. Select **Start Game**.
6. When it is your turn, click the die. If the roll produces legal moves, the available tokens glow.
7. Click a glowing token to move it. A token in the yard can only be selected on a six.
8. Land on an opponent token on an unsafe square to send that opponent token back to its yard. A capture does not grant an extra roll.
9. Continue through your matching colored home lane. A token must reach the center on an exact roll.
10. When all four of your tokens are home, you receive a rank. The Final Results screen shows the ranking and provides **Main Menu** and **Play Again** actions.

Bot turns are taken automatically. If a bot action cannot be completed, the gameplay screen shows the error and provides **Retry bot turn**.

## 6. Game Rules

The rules below are taken from the shared engine in `shared/ludoEngine.mjs` and the board definition in `shared/boardModel.json`.

| Rule | Implemented behavior |
| --- | --- |
| Players | A game accepts exactly 2, 3, or 4 players. Each player has four tokens, starts in the yard, and must be represented by a unique valid color and character. |
| Characters and colors | The UI offers Iron Man/blue, Captain America/green, Black Panther/red, and Vision/yellow. The engine keeps character identity and route color as separate values, so API callers can provide another valid unique assignment. |
| Turn order | Active players are visited in the fixed color order blue, red, green, yellow. Colors that are not in the match are skipped. |
| Leaving the yard | A yard token can move only when the roll is 6. It enters its color’s start square at relative progress 0. |
| Track and home lane | Each route has 52 outer-track positions followed by six positions in that player’s colored home lane and the center finish. |
| Normal movement | A token already on a route advances exactly the rolled number of positions. Tokens already home cannot move. |
| Exact finish | The finish is at route progress 58. A token must land on it exactly; a move that would pass it is illegal. |
| Sixes | A non-completing six keeps the same player’s turn after the move. The first two consecutive sixes are playable. A third consecutive six is canceled, makes no move, and passes the turn. A non-six resets the consecutive-six counter. |
| No legal move | If a roll has no legal token, the roll is cleared and the turn passes automatically. |
| Safe squares | There are eight designated safe squares on the outer track. Opponent tokens on a safe coordinate are not captured. |
| Captures | On an unsafe landing coordinate, all opponent tokens sharing that coordinate are returned to their yards. Friendly tokens are not captured. Captures do not provide a bonus roll. |
| Player completion | A player completes when all four tokens are home. Their rank is appended to the ranking list. |
| Game completion | The frontend uses the default `endOnFirstWin=false`: after all but one player have ranked, the remaining player receives the final rank and the game ends. The API/engine also accepts `endOnFirstWin=true`, which ends the game as soon as the first player completes. |

## 7. Game Saving and Restoration

### Default web/backend mode

- The backend writes each game as a JSON save file in `backend/.ludo-saves/` using the game ID as the filename.
- The frontend stores only the current game ID in browser `localStorage` under `ludo-game`.
- Refreshing or reopening the app asks the backend for that ID and restores the full snapshot, including the pending roll, legal moves, token coordinates, ranking, and winner.
- A backend restart does not remove the save files. If the referenced save is missing, the frontend clears the stale reference and returns to the main menu.
- Selecting **Exit** from an active match or leaving the Final Results screen discards the saved match.

### Offline browser mode

- The local client stores one active match in the IndexedDB database `ludo-offline`, in the `games` object store under the `active` key.
- The last committed roll or move is restored when the same browser profile reopens the same site origin. The port is part of the origin.
- Completed matches reopen on Final Results until **Main Menu** or **Play Again** is selected.
- Clearing site data, using a private browsing session, changing the origin/port, or disabling browser storage can remove or prevent restoration.
- If IndexedDB is unavailable or a transaction fails, the app reports an offline-storage error and keeps the previous committed state.

## 8. Technology Stack

- **Frontend:** React 19, React DOM, Vite 8, JavaScript modules, CSS, and the Fredoka font package.
- **Game engine:** Shared ES modules (`shared/ludoEngine.mjs`, `shared/ludoSession.mjs`) used by the backend and offline client for consistent rules.
- **Board rendering:** React components with a CSS-rendered 15 × 15 board, token assets, movement animation, and safe-square markers.
- **Audio:** Web Audio API effects plus the bundled `frontend/src/assets/music-2.ogg` background loop.
- **Backend:** Node.js, Express 5, CORS, dotenv, and atomic JSON file persistence in `backend/.ludo-saves/`.
- **Browser persistence:** IndexedDB for offline game state and `localStorage` for frontend preferences and the HTTP resume reference.
- **Android:** Capacitor 8, Android Gradle tooling, and a bundled local-mode WebView app.
- **Testing and quality:** Node’s built-in test runner and ESLint.

The dependency manifests also contain Three.js, React Three Fiber, and Drei for the standalone `frontend/src/Board3D.jsx` component. The current `App` gameplay route renders the CSS board in `LudoBoard.jsx`. Mongoose and Socket.IO are declared in `backend/package.json`, but the current server implementation uses REST endpoints and filesystem saves instead of MongoDB or Socket.IO.

## 9. Project Structure

```text
.
├── README.md
├── package.json                 # Root dependency metadata
├── package-lock.json
├── Screenshort/                 # Existing captured screenshots; filenames preserved
│   ├── main-menu.png
│   ├── player-setup.png
│   ├── player-setup 2.png
│   ├── player-setup 3.png
│   ├── game-board.png
│   ├── gameplay.png
│   └── settings.png
├── shared/
│   ├── boardModel.json          # Track, yards, safe squares, lanes, finish
│   ├── boardModel.mjs           # Board coordinate and route helpers
│   ├── ludoEngine.mjs           # Rules, dice, movement, captures, bots
│   └── ludoSession.mjs          # Snapshots, revisions, HTTP/offline commands
├── backend/
│   ├── .env.example             # PORT and FRONTEND_URL defaults
│   ├── package.json
│   ├── .ludo-saves/             # Generated backend save files; ignored by Git
│   └── src/
│       ├── server.js            # Express API and game routes
│       └── game/
│           ├── gameStore.js     # Atomic JSON save-file store
│           ├── ludoGame.js      # CommonJS bridge to the shared engine
│           └── *.test.js        # Engine, API, persistence, and rendering tests
├── frontend/
│   ├── package.json
│   ├── vite.config.js           # Web and Android build modes
│   ├── capacitor.config.json    # Capacitor app configuration
│   ├── public/                  # Board, token, dice, settings, and app assets
│   ├── src/
│   │   ├── App.jsx              # Menu, setup flow, game lifecycle, restoration
│   │   ├── GameplayScreen.jsx   # Live board layout, seats, die, status
│   │   ├── LudoBoard.jsx        # Board grid, token placement, movement visuals
│   │   ├── FinalResults.jsx     # Winner and ranking screen
│   │   ├── SettingsPage.jsx     # Background music and volume settings
│   │   └── game/
│   │       ├── httpGameClient.js    # REST client for backend mode
│   │       ├── localGameClient.js   # Browser client using shared commands
│   │       └── offlineGameStore.js  # IndexedDB transaction layer
│   └── android/                # Capacitor Android project
└── AUDIO_CREDITS.md
```

Generated dependency folders and frontend build output (`node_modules/`, `frontend/dist/`, and `frontend/dist-android/`) are intentionally omitted from the tree above.

## 10. Troubleshooting

### The frontend shows a backend error

Start the backend in a separate terminal:

```bash
npm --prefix backend run dev
```

Then check `http://localhost:5000/api/health`. If you changed `PORT`, update the API URL in `frontend/src/game/httpGameClient.js`. If you changed the Vite port, set `FRONTEND_URL` in `backend/.env` to the exact frontend origin and restart the backend.

### The app cannot restore a web-mode game

The backend must be running and the browser must retain the `ludo-game` localStorage entry. If the backend reports that the game ID no longer exists, the app clears the stale reference and shows the main menu. A restore request that cannot reach the backend shows **Retry**; start the backend and retry before starting another match.

### The app cannot restore an offline game

Use the same browser profile and the same URL/port used to create the match. Check that IndexedDB is enabled and that the page is not running in a private browsing session with storage restrictions. Browser site-data cleanup removes the offline save.

### A token cannot be selected after rolling

The roll may have no legal moves, the token may need a six to leave the yard, the token may already be home, or the roll may overshoot the exact center finish. The game automatically passes the turn when no legal move exists. A third consecutive six is also intentionally canceled and passed.

### Dependency installation or Vite startup fails

Check the runtime versions first:

```bash
node --version
npm --version
```

Use Node.js 22.12+ and reinstall from the checked-in lockfiles:

```bash
npm --prefix backend ci
npm --prefix frontend ci
```

### Android sync or Gradle build fails

Confirm `JAVA_HOME` points to JDK 21, `ANDROID_HOME` points to the Android SDK, and Android SDK Platform 36 is installed. The Android build uses the local-mode bundle and should be run after:

```bash
npm --prefix frontend run android:sync
```

The packaged app requires an Android WebView based on Chromium 120 or newer.

