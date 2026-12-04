# PT Diary · 운동·PT 기록과 트레이너 협업

PT Diary는 주식회사 에이아이아테나(AI ATENA)의 회원·퍼스널 트레이너 협업 프로젝트입니다. 운동과 PT 수업 기록, 일정, 컨디션, 트레이너 피드백과 회복 일정을 함께 관리합니다.

- 회원: 운동·수업 기록, 진행 상황 확인, 배정된 회복 일정 수행
- 트레이너: 회원·예약·운동 루틴·피드백 및 회복 일정 관리
- 관리자: 회원·트레이너 승인과 운영 현황 관리
- AI 보조 기능: 구성된 모델 서비스를 활용한 자세·식사 등 분석과 운동 계획 지원

Expo·React Native 앱과 Express API, PostgreSQL로 구성되며, 한국어·영문 화면을 제공합니다.

[AI ATENA 회사 홈페이지](https://www.aiatena.com/) · [공개 프로젝트 소개](https://www.aiatena.com/research/projects/) · [개발 환경 안내](DEVELOPMENT.md)

이용 조건과 상업적 사용 범위는 [LICENSE](LICENSE)를 확인해 주세요.

## English overview

PT Diary is a fitness app for members and personal trainers. It combines workout and PT session logs, condition tracking, trainer feedback, and recovery schedules. AI-assisted features cover posture, body composition, meals, and outdoor workouts.

| Role | Features |
| --- | --- |
| Member | Log workouts and PT sessions, track condition and progress, review assigned recovery schedules, and plan outdoor activities. |
| Trainer | Manage members, appointments, videos, routines, nutrition, events, revenue, and recovery assignments. |
| Administrator | Manage members and trainer approvals and view membership, attendance, and revenue information at `/admin`. |

## Architecture

PT Diary uses Expo SDK 54, React Native 0.81, React Navigation 7, and TypeScript. An Express 5 API uses Drizzle ORM and a PostgreSQL connection pool.

```mermaid
flowchart LR
    Member["Member app"] --> Client["Shared API client"]
    Trainer["Trainer app"] --> Client
    Client <--> Cache["AsyncStorage"]
    Client -->|"REST and role-based authentication"| API["Express API"]
    Admin["Admin web dashboard"] --> API
    API -->|"Drizzle / pg"| DB[("PostgreSQL")]
    API -->|"Analysis, chat, speech recognition"| AI["OpenAI-compatible service"]
```

| Path | Responsibility |
| --- | --- |
| `index.js`, `src/App.tsx` | Register the Expo app, load fonts, and initialize React Query and the member and trainer authentication providers. |
| `src/navigation/` | Register the root stack and member and trainer tabs with React Navigation. Select entry screens based on authentication state and role. |
| `app/(tabs)/`, `app/(trainer-tabs)/` | Member and trainer tab screens. |
| `app/`, `components/`, `lib/`, `locales/` | Detail screens, shared UI, API and device services, and Korean and English localization. |
| `server/index.ts`, `server/routes.ts` | Set up middleware, reconcile parts of the database schema, serve static assets, and register the API. Member routes cover authentication, profiles, workout records, and events. |
| `server/trainer-routes.ts`, `server/recovery-routes.ts`, `lib/recovery-state.ts` | Handle trainer operations and recovery schedule state transitions. |
| `server/ai-routes.ts` | Implements body, posture, and meal analysis, Athena chat, speech-to-text, outdoor planning, and fitness assessment. |
| `server/admin-routes.ts`, `server/templates/admin-dashboard.html` | Administrator authentication and the separate HTML dashboard. |
| `server/db.ts`, `server/storage.ts`, `shared/schema.ts` | Connection pool, data access, Drizzle schema, and shared types. |

### Authentication and data

The member and trainer apps use role-specific JWT authentication and a shared API client. On the server, `refresh_tokens` stores token hashes and their expiration and revocation state. Social login requires provider configuration. The public release does not seed an administrator with a fixed password.

| Area | Representative tables |
| --- | --- |
| Accounts and relationships | `users`, `trainers`, `trainer_members`, `trainer_connect_requests`, `refresh_tokens` |
| Training records | `workout_records`, `trainer_pt_lessons`, `analysis_records`, `posture_tracking`, `meal_records` |
| Scheduling and content | `trainer_schedules`, `trainer_videos`, `trainer_routines`, `exercise_guides`, `recovery_schedules` |
| Events and business | `trainer_events`, `event_registrations`, `trainer_revenues`, `member_payments`, `memberships`, `gym_attendance` |

`server/index.ts` creates or reconciles some tables separately from the shared Drizzle schema. For example, `workout_records` stores record details as JSONB. `lib/storage.ts` caches personal exercise, PT, and condition records in AsyncStorage. The app can reconcile local records using `POST /api/workout-records/sync`.

### AI and recovery workflows

The app sends user-provided images, video frames, audio, or text to the relevant API route. Express calls the configured model service. The app displays the response and can store and compare analysis records through `/api/analysis-records`.

| Route | Purpose |
| --- | --- |
| `POST /api/ai/body-analysis` | Body analysis from images |
| `POST /api/ai/posture-analysis` | Exercise posture analysis |
| `POST /api/ai/meal-analysis` | Meal image analysis |
| `POST /api/ai/athena-chat` | Athena chat |
| `POST /api/ai/speech-to-text` | Audio transcription |
| `POST /api/ai/outdoor-plan` | Outdoor workout planning |
| `POST /api/trainer/recovery-schedules/ai-draft` | Create a draft recovery schedule for trainer review |

A trainer can edit a recovery draft and assign it to a member. The member checks off the assigned items. The status progresses from `draft` to `assigned` to `completed`.

Earlier design documents described Expo Router layouts and a hosted database. The current source registers screens with React Navigation and uses the PostgreSQL database specified by `DATABASE_URL`. API paths above reflect the current route definitions.

## Local setup

See the [local development guide](DEVELOPMENT.md) for a clean checkout, VS Code debugging, environment variables, and troubleshooting.

For Expo web, the API, and a small development database, start with 4 logical CPU threads, 8 GB RAM, and 15 GB of free SSD space. Android emulation needs additional resources.

Install Node.js, npm, and a separate development PostgreSQL database. The API and web builds were verified with Node.js 24.

```sh
git clone https://github.com/jhpark-hue/pt-diary.git
cd pt-diary
npm ci
```

Create a local `.env` file and supply your own settings.

```dotenv
DATABASE_URL=
SESSION_SECRET=
JWT_SECRET=
AI_INTEGRATIONS_OPENAI_API_KEY=
AI_INTEGRATIONS_OPENAI_BASE_URL=
EXPO_PUBLIC_API_URL=http://127.0.0.1:5000
PORT=5000
TEST_CLEANUP_SCHEDULE=off
```

- Set `DATABASE_URL` to a new development database. Generate independent random values for `SESSION_SECRET` and `JWT_SECRET`, for example by running `node -p "require('node:crypto').randomBytes(32).toString('hex')"` twice.
- The current API initializes an OpenAI-compatible client at startup. Configure the provider API key and base URL before starting the server.
- `EXPO_PUBLIC_API_URL` is included in the client bundle. For a physical device, use a development-server address it can reach. Keep secrets in the server environment.

Apply the schema to the empty development database, start the API, and run Expo in a separate terminal.

```sh
node --env-file=.env node_modules/drizzle-kit/bin.cjs push
node --env-file=.env --import tsx server/index.ts
```

```sh
npm start
```

Open the web app from the Expo menu. Native Android and iOS builds require their respective platform tools.

## Build and tests

```sh
npm run server:build
npx expo export --platform web
node --import tsx/esm --test test/location.test.ts test/elevation.test.ts test/outdoor-workout.test.ts
```

The API bundle is written to `server_dist/` and the web export to `dist/`. The static web export can be served independently. Sign-in and record storage require a running API and database. AI calls and native-device execution were outside the basic build verification.

## Contributing

Bug reports, documentation improvements, tests, and code contributions are welcome. Good starting points include local startup with optional AI features, accessibility, Korean and English translations, and tests for workout and recovery flows.

1. Open a GitHub issue with the expected behavior, actual behavior, and steps to reproduce. For a larger change, discuss the scope in an issue before starting.
2. Fork the repository, create a branch from `main`, and make a focused change. Use synthetic data in examples and test fixtures.
3. Run the relevant checks listed under **Build and tests**. Open a pull request that explains the change and lists the checks you ran. Link the issue when applicable.

Keep credentials, production addresses, and real customer or member data out of issues and pull requests. Report suspected security vulnerabilities privately to the maintainer through the [account profile](https://github.com/jhpark-hue). The repository license applies to use of the project. For commercial use, request written permission from the copyright holder.

## Copyright registration and license

Registered with the Korea Copyright Commission as a computer program work.

- **Registered title** — AI(에이아이) 기반 Fitness(피트니스) Diary(다이어리) 어플
- **Registration number** — C-2026-047297
- **Registration date** — September 22, 2026
- **Author and registered rights holder** — AI ATENA Co., Ltd. (주식회사 에이아이아테나)

Noncommercial research, education, and personal study are permitted. Commercial use requires prior written permission. See [LICENSE](LICENSE) for the terms.
