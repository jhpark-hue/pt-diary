/**
 * Minimal OpenAI SDK mock for server-side integration tests.
 *
 * Returns a hard-coded but structurally valid outdoor-plan JSON so the
 * /api/ai/outdoor-plan route handler can run end-to-end without a real API key.
 */

const MOCK_PLAN = {
  routeType: "걷기/러닝 코스",
  totalDistance: "1.2",
  estimatedTime: "20분",
  estimatedCalories: "80 kcal",
  elevationGain: "10m",
  difficulty: "쉬움",
  summary: "평탄한 지형으로 구성돼 초보자에게 적합해요.",
  courseWaypoints: [
    {
      order: 1,
      latitude: 37.5665,
      longitude: 126.978,
      label: "출발지",
      elevation: 38,
      direction: "북동쪽으로 직진",
      slope: "평지",
    },
    {
      order: 2,
      latitude: 37.5685,
      longitude: 126.9793,
      label: "중간 지점",
      elevation: 40,
      direction: "계속 북동쪽",
      slope: "완만한 오르막 2%",
    },
    {
      order: 3,
      latitude: 37.5715,
      longitude: 126.983,
      label: "도착지",
      elevation: 46,
      direction: "목적지 도착",
      slope: "평지",
    },
  ],
  segments: [
    {
      name: "출발 구간",
      distance: "0.6km",
      elevationChange: "+2m",
      difficulty: "쉬움",
      startWaypoint: 1,
      endWaypoint: 2,
      direction: "출발지에서 북동쪽으로 600m 직진해요",
      terrainType: "아스팔트",
      slopeInfo: "평균 경사 1%",
      breathingTip: "코로 3초 들이쉬고 입으로 5초 내쉬어요",
      restRecommendation: "구간 중반에 30초 휴식을 취해요",
      bodyTypeExercise: "팔을 가볍게 흔들며 걸어요",
    },
    {
      name: "도착 구간",
      distance: "0.6km",
      elevationChange: "+6m",
      difficulty: "쉬움",
      startWaypoint: 2,
      endWaypoint: 3,
      direction: "중간 지점에서 계속 북동쪽으로 600m 이동해요",
      terrainType: "산책로",
      slopeInfo: "평균 경사 2%",
      breathingTip: "일정한 리듬으로 호흡을 유지해요",
      restRecommendation: "도착 후 스트레칭으로 마무리해요",
      bodyTypeExercise: "어깨를 펴고 허리를 곧게 세워 걸어요",
    },
  ],
  generalTips: [
    "운동 전 충분한 준비 운동을 해요",
    "수분을 자주 보충해요",
    "운동 후 정리 운동을 꼭 해요",
  ],
  bodyTypeExercises: [
    {
      name: "어깨 스트레칭",
      description: "양팔을 앞으로 뻗어 어깨 근육을 이완해요. 10초간 유지해요.",
      targetArea: "어깨",
      duration: "10초 × 3회",
      benefit: "어깨 긴장을 풀어줘 자세 교정에 도움이 돼요",
    },
  ],
  personalizedNote: "꾸준히 걷기 운동을 유지해요. 점진적으로 거리를 늘려가요.",
};

export default class OpenAI {
  constructor() {}

  chat = {
    completions: {
      create: async () => ({
        choices: [
          {
            message: { content: JSON.stringify(MOCK_PLAN) },
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 200, total_tokens: 210 },
        model: "gpt-5-mini",
      }),
    },
  };
}
