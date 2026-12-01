# PT Diary

PT Diary는 회원과 트레이너가 운동 기록과 PT 수업을 관리하는 피트니스 앱입니다. 회원용 화면과 트레이너용 화면을 제공하며, 자세·식단·야외 운동 분석은 서버와 연동합니다.

## 주요 기능

| 사용자 | 기능 |
| --- | --- |
| 회원 | 운동·PT 수업 기록, 컨디션 기록, 변화 추이 확인, 야외 운동 경로 조회 |
| 트레이너 | 회원 관리, 운동 루틴과 회복 일정 배정, 수업 일정 및 영상 피드백 관리 |
| AI 연동 | 식단·자세 분석, 운동 관련 질의와 추천. 실행하려면 모델 서비스 설정이 필요합니다. |

## 아키텍처

| 계층 | 구성 |
| --- | --- |
| 앱 | Expo, React Native, TypeScript. 웹과 모바일에서 공통 앱 소스를 사용합니다. |
| 화면과 탐색 | `app/`에 화면과 회원·트레이너 탭이 있고, `src/`에 앱 진입점과 탐색 구성이 있습니다. |
| API | `server/`의 Express 서버가 인증, 운동·수업 기록, 회복 일정 및 AI 요청을 처리합니다. |
| 데이터 | `shared/schema.ts`의 Drizzle 스키마로 PostgreSQL을 사용합니다. |
| 공통 코드 | `components/`, `lib/`, `locales/`에 UI, API 연결 코드, 번역 리소스가 있습니다. |

회원 또는 트레이너가 앱에서 요청하면 Express API가 인증과 입력을 확인한 뒤 PostgreSQL에 기록하거나 조회합니다. AI 기능을 선택하면 서버가 설정된 모델 서비스에 요청합니다.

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
