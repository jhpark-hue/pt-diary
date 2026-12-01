# PT Diary

PT Diary는 회원과 트레이너가 운동 기록과 PT 수업을 관리하는 피트니스 앱입니다. 회원용 화면과 트레이너용 화면을 제공하며, 자세·식단·야외 운동 분석은 서버와 연동합니다.

## 주요 기능

| 사용자 | 기능 |
| --- | --- |
| 회원 | 운동·PT 수업 기록, 컨디션 기록, 변화 추이 확인, 야외 운동 경로 조회 |
| 트레이너 | 회원 관리, 운동 루틴과 회복 일정 배정, 수업 일정 및 영상 피드백 관리 |
| AI 연동 | 식단·자세 분석, 운동 관련 질의와 추천. 실행하려면 모델 서비스 설정이 필요합니다. |

## 아키텍처

현재 공개 코드 기준으로 Expo SDK 54, React Native 0.81, React Navigation 7을 사용합니다. 서버는 Express 5와 TypeScript로 작성되며, PostgreSQL 접근에는 Drizzle ORM과 `pg` 연결 풀을 사용합니다.

```mermaid
flowchart LR
    Member["회원 앱"] --> Client["API 클라이언트"]
    Trainer["트레이너 앱"] --> Client
    Client <--> Cache["AsyncStorage · 앱 캐시"]
    Client -->|"REST · 역할별 인증"| API["Express API"]
    Admin["관리자 웹 · /admin"] --> API
    API -->|"Drizzle · pg"| DB[("PostgreSQL")]
    API -->|"분석 · 채팅 · 음성 인식"| AI["OpenAI 호환 서비스"]
```

### 앱 구조와 화면 전환

| 경로 | 역할 |
| --- | --- |
| `index.js`, `src/App.tsx` | Expo 앱 등록과 최상위 구성. 글꼴, React Query, 회원·트레이너 인증 컨텍스트를 초기화합니다. |
| `src/navigation/` | React Navigation의 루트 스택과 회원·트레이너 탭을 구성합니다. 인증 상태와 역할에 따라 진입 화면이 달라집니다. |
| `app/(tabs)/`, `app/(trainer-tabs)/` | 회원 홈·운동·컨디션·AI·PT 일지와 트레이너 홈·회원·일정·영상·영양·매출·이벤트·프로필 화면입니다. |
| `app/` | 운동 실행, 자세·식단 분석, 아테나 채팅, 트레이너 피드백, 회복 일정 등 상세 화면입니다. |
| `components/`, `lib/`, `locales/` | 공통 UI, API 요청·인증, 위치·고도 조회, 기기 저장소, 음성 기능, 한국어·영어 번역입니다. |

앱의 주요 기능은 회원·트레이너별 화면에서 출발합니다. 회원은 직접 작성한 운동 기록과 트레이너가 배정한 일정을 확인합니다. 트레이너는 회원 관리, 수업 기록, 일정 배정과 수행 여부 확인을 담당합니다. 관리자 화면은 Express가 `/admin`에서 별도의 HTML로 제공합니다.

### 서버 모듈과 API

| 경로 | 역할 |
| --- | --- |
| `server/index.ts` | 미들웨어 설정, 시작 시 DB 스키마 보정, 정적 파일과 관리자 화면 제공, HTTP 서버 실행 |
| `server/routes.ts` | 회원 가입·로그인, 소셜 로그인 경로, 프로필·운동 기록·이벤트 API, 기능별 라우트 연결 |
| `server/trainer-routes.ts` | 트레이너 인증과 회원 연결, 일정·영상·루틴·PT 수업·매출 관리 |
| `server/recovery-routes.ts`, `lib/recovery-state.ts` | 회복 일정 생성·편집·배정과 상태에 따른 변경 규칙 |
| `server/ai-routes.ts` | 체형·자세·식단 분석, 아테나 채팅, 음성 인식, 야외 운동 계획, 피트니스 상태 분석 |
| `server/admin-routes.ts`, `server/templates/admin-dashboard.html` | 관리자 인증, 회원·트레이너 관리, 회원권·출석·매출 조회 |
| `server/db.ts`, `server/storage.ts`, `shared/schema.ts` | PostgreSQL 연결 풀, 조회·저장 로직, Drizzle 스키마와 공유 타입 |

회원·트레이너 인증에는 역할별 JWT를 사용합니다. 앱은 공통 API 클라이언트에서 액세스 토큰을 사용하고, 갱신 경로에는 리프레시 토큰을 사용합니다. 서버의 `refresh_tokens`에는 리프레시 토큰의 해시와 만료·폐기 상태를 저장합니다. 소셜 로그인과 세션 경로는 별도 구성이 필요합니다. 관리자 인증은 `/api/admin/login`에서 처리하며, 공개본에는 초기 관리자 계정을 자동 생성하는 고정 인증값이 들어 있지 않습니다.

### 데이터 모델과 기록 동기화

| 영역 | 주요 테이블 |
| --- | --- |
| 계정과 연결 | `users`, `trainers`, `trainer_members`, `trainer_connect_requests`, `refresh_tokens` |
| 운동과 분석 이력 | `workout_records`, `trainer_pt_lessons`, `analysis_records`, `posture_tracking`, `meal_records` |
| 일정과 콘텐츠 | `trainer_schedules`, `trainer_videos`, `trainer_routines`, `exercise_guides`, `recovery_schedules` |
| 이벤트와 운영 | `trainer_events`, `event_registrations`, `trainer_revenues`, `member_payments`, `memberships`, `gym_attendance` |

`shared/schema.ts`에 정의된 테이블 외에 서버 시작 코드에서 생성하거나 보정하는 테이블도 있습니다. 예를 들어 `workout_records`는 `server/index.ts`에서 생성되며, 운동 기록의 세부 내용을 JSONB로 저장합니다.

`lib/storage.ts`는 개인 운동·PT 수업·컨디션 기록을 앱 저장소에 캐시합니다. 연결된 상태에서 서버 기록을 조회해 캐시를 갱신하고, 동기화 API인 `POST /api/workout-records/sync`로 로컬 기록을 서버에 반영합니다.

### AI 분석과 회복 일정 흐름

1. 회원이 사진, 영상 프레임, 음성 또는 텍스트를 기능별 화면에서 입력합니다.
2. 앱이 해당 기능의 Express API를 호출합니다. 서버는 요청을 처리하고 설정된 OpenAI 호환 서비스에 분석을 요청합니다.
3. 응답은 분석 화면에 표시되며, 저장한 분석 결과는 `/api/analysis-records`를 통해 조회하거나 비교할 수 있습니다.
4. 회복 일정은 별도 흐름입니다. 트레이너가 AI 초안을 생성하거나 직접 작성하고, 내용을 검토한 뒤 회원에게 배정합니다. 회원이 체크리스트를 수행하면 상태가 `draft` → `assigned` → `completed`로 진행됩니다.

| 대표 경로 | 용도 |
| --- | --- |
| `POST /api/ai/body-analysis` | 사진 기반 체형 분석 |
| `POST /api/ai/posture-analysis` | 운동 자세 분석 |
| `POST /api/ai/meal-analysis` | 식단 이미지 분석 |
| `POST /api/ai/athena-chat` | 아테나 채팅 |
| `POST /api/ai/speech-to-text` | 음성 입력 전사 |
| `POST /api/ai/outdoor-plan` | 야외 운동 계획 |
| `POST /api/trainer/recovery-schedules/ai-draft` | 트레이너용 회복 일정 초안 |

### 이전 설계와 현재 구현

- 첨부 개발 문서의 Expo Router·`_layout.tsx` 중심 설명은 이전 구조에 해당합니다. 현재 파일은 `app/`에 두고, 실제 화면 등록과 전환은 `src/navigation/`의 React Navigation에서 담당합니다.
- 이전 문서에 기재된 호스팅 DB는 당시 운영 환경입니다. 공개본은 `DATABASE_URL`로 개발자가 준비한 PostgreSQL에 연결합니다.
- API 경로는 현재 라우트 선언을 기준으로 합니다. 예를 들어 체형 분석은 `/api/ai/body-analysis`, 분석 기록은 `/api/analysis-records`입니다. AI 제공자와 모델 동작은 설정 및 실행 환경에 따라 달라집니다.

## 로컬 설치

Node.js와 npm, 별도의 개발용 PostgreSQL이 필요합니다. 서버와 웹 빌드는 Node.js 24에서 확인했습니다.

```sh
git clone https://github.com/jhpark-hue/pt-diary.git
cd pt-diary
npm ci
```

로컬에서 `.env` 파일을 만들고 아래 변수에 자신의 개발 환경 값을 설정합니다. 아래에는 실제 접속 정보나 인증 값이 없습니다.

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

- `DATABASE_URL`에는 별도로 만든 빈 개발 DB의 접속 URL을 넣습니다.
- `SESSION_SECRET`과 `JWT_SECRET`은 각각 다른 임의 값을 사용합니다. `node -p "require('node:crypto').randomBytes(32).toString('hex')"`를 두 번 실행해 생성할 수 있습니다.
- 현재 공개본의 서버는 시작할 때 OpenAI 호환 클라이언트를 초기화합니다. API를 실행하려면 `AI_INTEGRATIONS_OPENAI_API_KEY`와 해당 서비스의 `AI_INTEGRATIONS_OPENAI_BASE_URL`을 설정합니다.
- `EXPO_PUBLIC_API_URL`은 앱에 포함되는 공개 설정입니다. 실기기에서는 그 기기에서 접근 가능한 개발 서버 주소를 사용합니다. API 키와 세션 비밀 값은 서버 환경 변수에만 둡니다.

### API와 앱 실행

빈 개발 DB에 스키마를 적용하고 API를 시작합니다. 기존 데이터가 들어 있는 DB에는 아래 스키마 적용 명령을 실행하기 전에 변경 내용을 확인하세요.

```sh
node --env-file=.env node_modules/drizzle-kit/bin.cjs push
node --env-file=.env --import tsx server/index.ts
```

다른 터미널에서 Expo를 시작합니다.

```sh
npm start
```

Expo 실행 메뉴에서 웹을 열 수 있습니다. Android·iOS 네이티브 빌드에는 각 플랫폼 개발 도구가 필요합니다.

## 빌드와 테스트

```sh
npm run server:build
npx expo export --platform web
node --import tsx/esm --test test/location.test.ts test/elevation.test.ts test/outdoor-workout.test.ts
```

API 번들은 `server_dist/`, Expo 웹 빌드는 `dist/`에 생성됩니다. 웹 빌드는 정적 파일로 확인할 수 있으며, 로그인과 기록 저장은 실행 중인 API 및 DB가 필요합니다. AI 호출과 실기기 실행은 공개본의 기본 빌드 검증 범위에 포함되지 않았습니다.

## 저작권 등록 및 라이선스

한국저작권위원회 컴퓨터프로그램저작물 등록

- 등록 제호 — AI(에이아이) 기반 Fitness(피트니스) Diary(다이어리) 어플
- 등록번호 — C-2026-047297
- 등록일 — 2026년 9월 22일
- 저작자 및 등록권리자 — 주식회사 에이아이아테나

비상업적 연구·교육·개인 학습을 허용합니다. 상업적 이용에는 사전 서면 허가가 필요합니다. 재배포 조건과 문의처는 [라이선스](LICENSE)를 확인해 주세요.
