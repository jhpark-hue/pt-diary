# PT Diary local development

This guide gets a developer from a clean checkout to a local Expo web app and Express API. See the [architecture overview](README.md#architecture) for the request flow and module boundaries.

## Development machine

These are planning estimates for one developer, a small local PostgreSQL database, and sample records. They are not formal minimums or production sizing results. Disk figures are free space and include room for the development tools, dependencies and build artifacts.

| Workload | Suggested starting point | Comfortable setup |
| --- | --- | --- |
| VS Code, API, PostgreSQL and Expo web | 4 logical CPU threads, 8 GB RAM, 15 GB free SSD space | 8 threads, 16 GB RAM, 25 GB free SSD space |
| Above plus an Android emulator | 8 logical CPU threads with virtualization, 16 GB RAM, 30 GB free SSD space | 8+ threads, 32 GB RAM, 50 GB free SSD space |
| iOS simulator or native build | A Mac that supports the required Xcode version, 16 GB RAM, 35 GB free SSD space | 24 GB RAM or more and 50 GB free SSD space |

A dedicated GPU is unnecessary for the web/API workflow with a hosted OpenAI-compatible service. A physical Android device can reduce the load from an emulator. Development tools and simulator requirements depend on the platform. [Expo setup guide](https://docs.expo.dev/get-started/set-up-your-environment/)

## 1. Prepare the workspace

Install Git, Node.js with npm, and PostgreSQL. Node.js 24 was used for the public repository's API and Expo web build checks. Clone the repository and install locked dependencies.

```sh
git clone https://github.com/jhpark-hue/pt-diary.git
cd pt-diary
node --version
npm ci
```

Create an empty local PostgreSQL database and a development role with permission to create tables in that database. Create `.env` in the repository root. Leave `.env` untracked and supply your own values for blank entries.

```dotenv
DATABASE_URL=
SESSION_SECRET=
JWT_SECRET=
AI_INTEGRATIONS_OPENAI_API_KEY=
AI_INTEGRATIONS_OPENAI_BASE_URL=
EXPO_PUBLIC_API_URL=http://127.0.0.1:5000
TEST_CLEANUP_SCHEDULE=off
PORT=5000
```

| Setting | What to supply |
| --- | --- |
| `DATABASE_URL` | Your local PostgreSQL connection URI. Use a database dedicated to development. |
| `SESSION_SECRET`, `JWT_SECRET` | Two independent random values. Run `node -p "require('node:crypto').randomBytes(32).toString('hex')"` separately for each. |
| `AI_INTEGRATIONS_OPENAI_API_KEY`, `AI_INTEGRATIONS_OPENAI_BASE_URL` | Credentials and endpoint from your development AI provider. The server initializes an OpenAI-compatible client on startup. Without a key the current API exits even if the first action does not use AI. |
| `EXPO_PUBLIC_API_URL` | URL the web browser or device can reach. This value is built into the client bundle. Store private values only in server settings. |
| `TEST_CLEANUP_SCHEDULE` | Set to `off` for this local walkthrough. |

## 2. Initialize and run

Apply the schema to the empty development database and start the API in one terminal.

```sh
node --env-file=.env node_modules/drizzle-kit/bin.cjs push
node --env-file=.env --import tsx server/index.ts
```

Start the web interface in a second terminal. Open the URL printed by Expo.

```sh
npx expo start --web --localhost
```

Check that the Expo page loads, then create a disposable member account through the signup screen and verify that sign-in and a sample workout save work with the API. A newly initialized database contains no preconfigured administrator credentials. Never use real member data for a local smoke test.

For an Android or iOS device, follow the [Expo device setup](https://docs.expo.dev/get-started/set-up-your-environment/). Loopback on a device refers to that device. Use a reachable development API address and check the server's origin policy in [server/index.ts](server/index.ts) if requests are blocked. Restart Expo after changing `EXPO_PUBLIC_API_URL`.

## VS Code debugging

Open the repository root with `code .`, or use **File → Open Folder**. In VS Code's integrated terminal, check `node --version` and run `npm ci`. For a server breakpoint, create `.vscode/launch.json` locally with the configuration below. Start **Debug API** from **Run and Debug**, then exercise the relevant screen or endpoint. Stop the terminal instance of the API first if it is using the same port.

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug API",
      "type": "node",
      "request": "launch",
      "runtimeArgs": ["--import", "tsx"],
      "program": "${workspaceFolder}/server/index.ts",
      "cwd": "${workspaceFolder}",
      "envFile": "${workspaceFolder}/.env",
      "env": { "NODE_ENV": "development" },
      "console": "integratedTerminal",
      "skipFiles": ["<node_internals>/**"]
    }
  ]
}
```

The debugger uses the Node.js runtime available to the VS Code workspace. For browser-side breakpoints, open the app in Chrome or Edge and use the browser's developer tools. See the [VS Code Node.js debugging guide](https://code.visualstudio.com/docs/nodejs/nodejs-debugging).

## Build, test and troubleshoot

```sh
npm run server:build
npx expo export --platform web
npm run check:translations
node --import tsx/esm --test test/location.test.ts test/elevation.test.ts test/outdoor-workout.test.ts
```

- API output goes to `server_dist/` and the web export to `dist/`. A static web page can load independently, while sign-in and saving records require the API and database.
- For **Missing credentials** on API startup, check the provider key and base URL in `.env` and ensure the process loaded that file. Keep the key server-side.
- For a PostgreSQL connection error, check the host, role permissions and database name before applying the schema again. For a blocked request from Expo, confirm the client URL, port, and allowed origin.
- The public build checks covered the web export, API bundling, and 48 location, elevation, and outdoor workout tests. They did not validate a mobile release or live AI calls.
