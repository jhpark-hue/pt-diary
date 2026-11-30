export default {
  title: "AI 식단 분석",

  mealType: {
    breakfast: "아침",
    lunch: "점심",
    dinner: "저녁",
    snack: "간식",
  },

  duration: {
    lessThanMinute: "1분 미만",
    hourMinute: "%{h}시간 %{m}분",
    hour: "%{h}시간",
    minute: "%{m}분",
  },

  tabs: {
    analysis: "식단 분석",
    guide: "식단 가이드",
  },

  permission: {
    title: "권한 필요",
    camera: "카메라 접근 권한이 필요합니다.\n설정에서 카메라 권한을 허용해 주세요.",
    photo: "사진 접근 권한이 필요합니다.\n설정에서 사진 접근을 허용해 주세요.",
  },

  alert: {
    notice: "알림",
    error: "오류",
    cameraErrorTitle: "카메라 오류",
    cameraErrorMsg: "카메라를 실행할 수 없어요.\n갤러리에서 사진을 선택해 주세요.",
    openGallery: "갤러리 열기",
    close: "닫기",
    photoProcessError: "사진을 처리할 수 없어요. 다시 시도해 주세요.",
    photoPickError: "사진을 가져오는 중 문제가 발생했어요.",
    selectBeforePhoto: "식사 전 사진을 선택해 주세요.",
    analysisFailTitle: "분석 실패",
    analysisFailMsg: "분석에 실패했어요. 다른 사진으로 다시 시도해 주세요.",
    analysisError: "AI 식단 분석 중 오류가 발생했어요.\n다시 시도해 주세요.",
    saveDoneTitle: "저장 완료",
    saveDoneMsg: "식단 기록이 저장되었습니다.",
    saveError: "저장에 실패했어요.",
    guideFailTitle: "실패",
    guideFailMsg: "AI 식단 가이드 생성에 실패했어요.",
    guideError: "AI 식단 가이드 생성 중 오류가 발생했어요.",
  },

  summary: {
    title: "오늘의 영양 섭취",
    protein: "단백질",
    carbs: "탄수화물",
    fat: "지방",
    mealCount: "%{count}끼 기록됨",
  },

  photo: {
    before: "식사 전",
    after: "식사 후",
    required: "필수",
    optional: "선택",
    add: "사진 추가",
    help: "식사 전 사진은 필수, 식사 후 사진을 함께 등록하면 실제 섭취량을 분석합니다",
  },

  durationCard: {
    title: "식사 소요 시간",
    tooFast: "⚠️ 너무 빠름",
    aBitFast: "조금 빠름",
    proper: "적정",
    enough: "충분",
  },

  analyze: {
    analyzing: "AI 분석 중...",
    compare: "AI 전/후 비교 분석",
    single: "AI 식단 분석",
  },

  result: {
    title: "분석 결과",
    protein: "단백질",
    carbs: "탄수화물",
    fat: "지방",
    balanceTitle: "영양 균형",
    score: "%{score}점",
    recognizedFoods: "인식된 음식",
    calorieUnit: "%{cal} kcal",
    proteinShort: "단 %{value}g",
    carbsShort: "탄 %{value}g",
    fatShort: "지 %{value}g",
    exerciseTitle: "칼로리 소모 시간",
    walking: "걷기",
    running: "달리기",
    cycling: "자전거",
    minutes: "%{value}분",
    adviceTitle: "식단 개선 조언",
    eatingSpeedTitle: "식사 속도 분석",
    speedFast: "빠름",
    speedModerate: "보통",
    speedProper: "적정",
    eatingTime: "식사 시간: %{duration}",
    saveRecord: "기록 저장",
    retry: "다시 분석",
  },

  history: {
    title: "오늘의 식단 기록",
    proteinShort: "단 %{value}g",
    carbsShort: "탄 %{value}g",
    fatShort: "지 %{value}g",
  },

  guide: {
    loading: "AI가 오늘 식단을 분석하고 있습니다...",
    ctaTitle: "AI 식단 가이드",
    ctaDescWithRecords: "오늘 %{count}끼 식사를 분석하여 맞춤 가이드를 드립니다.",
    ctaDescEmpty: "식사를 기록하면 AI가 맞춤 식단 가이드를 제공합니다.",
    ctaBtnGenerate: "AI 가이드 생성",
    ctaBtnPreview: "AI 가이드 미리 보기",
    overallTitle: "오늘 식단 평가",
    macroTitle: "목표 영양소",
    macroCalories: "칼로리(kcal)",
    macroProtein: "단백질",
    macroCarbs: "탄수화물",
    macroFat: "지방",
    mealPlanTitle: "추천 식사 구성",
    tipsTitle: "오늘의 식단 팁",
    regen: "다시 생성",
  },
};
