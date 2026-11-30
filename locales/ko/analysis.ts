export default {
  // ===== AI Body Analysis screen (ai-analysis.tsx) =====
  screenTitle: "AI 체형 분석",

  // Body type names (BODY MBTI)
  bodyTypeNames: {
    I: "I 타입 (균형 슬림)",
    V: "V 타입 (역삼각형)",
    A: "A 타입 (삼각형)",
    H: "H 타입 (일자형)",
    X: "X 타입 (모래시계)",
    O: "O 타입 (원형)",
  },

  // Stored feedback-request messages (sent to server)
  feedbackMsg: {
    trainerPostureRequest:
      "AI 체형 분석에서 촬영한 영상의 자세 피드백을 요청합니다.\nAI 분석 등급: %{grade} (%{score}/10)",
    aiPostureRequest: "AI 체형 분석에서 촬영한 영상의 AI 자세 피드백을 요청합니다.",
    fallbackExerciseName: "자세 분석",
  },

  // Alerts
  alert: {
    permissionTitle: "권한 필요",
    cameraPermission: "카메라 접근 권한이 필요합니다.\n설정에서 카메라 권한을 허용해 주세요.",
    cameraPermissionShort: "카메라 접근 권한이 필요합니다.",
    photoPermission: "사진 접근 권한이 필요합니다.\n설정에서 사진 접근을 허용해 주세요.",
    mediaPermission: "사진/동영상 접근 권한이 필요합니다.",
    cameraErrorTitle: "카메라 오류",
    cameraErrorMsg: "카메라를 실행할 수 없어요.\n갤러리에서 사진을 선택해 주세요.",
    openGallery: "갤러리 열기",
    close: "닫기",
    errorTitle: "오류",
    imagePickError: "사진을 가져오는 중 문제가 발생했어요. 다시 시도해 주세요.",
    comparisonPickError: "사진을 가져오는 중 문제가 발생했어요.",
    noticeTitle: "알림",
    selectBeforeAfter: "전(Before)과 후(After) 사진 모두 선택해 주세요.",
    comparisonFailed: "비교 분석에 실패했어요.",
    comparisonError: "AI 비교 분석 중 오류가 발생했어요. 다시 시도해 주세요.",
    selectFullBody: "먼저 전신 사진을 선택해 주세요.",
    analysisFailed: "분석에 실패했어요.",
    analysisError: "AI 분석 중 오류가 발생했어요. 다시 시도해 주세요.",
    frameExtractError: "영상에서 프레임을 추출하지 못했어요.",
    videoPickError: "영상을 가져오는 중 문제가 발생했어요. 다시 시도해 주세요.",
    selectVideo: "먼저 운동 영상을 선택해 주세요.",
    postureFailed: "자세 분석에 실패했어요.",
    postureError: "자세 분석 중 오류가 발생했어요. 다시 시도해 주세요.",
    requestDoneTitle: "요청 완료",
    trainerFeedbackSent: "트레이너에게 자세 피드백 요청이 전송되었습니다.\n자세 피드백 내역에서 확인할 수 있습니다.",
    viewFeedback: "피드백 내역 보기",
    confirm: "확인",
    noTrainer: "연결된 트레이너가 없어요.\n트레이너와 연동 후 이용해 주세요.",
    feedbackRequestFailed: "피드백 요청에 실패했어요.",
    aiFeedbackDoneTitle: "AI 피드백 완료",
    aiFeedbackSaved: "AI 트레이너의 자세 피드백이 저장되었습니다.\n자세 피드백 내역에서 확인할 수 있습니다.",
    aiFeedbackSaveFailed: "AI 피드백 저장에 실패했어요.",
  },

  // Server-bound default value used in requests (kept Korean by default)
  postureAnalysisLabel: "자세 분석",

  // Intro card
  intro: {
    title: "AI 체형 분석",
    desc: "전신 사진을 촬영하거나 선택하면\nAI가 체형, 자세, 비율을 분석하고\n미래 변화를 예측합니다",
    tipFront: "전신이 보이는 정면 사진",
    tipClothes: "몸에 맞는 옷 착용 권장",
    tipLight: "밝고 균일한 조명",
    tipBackground: "단색 배경 권장",
  },

  // Exercise data banner
  exerciseDataBanner: "운동 기록 %{count}건이 분석에 포함돼요",

  // Full body photo section
  fullBody: {
    title: "전신 사진 (필수)",
    photoDate: "촬영일: %{date}",
    camera: "카메라",
    gallery: "갤러리",
  },

  // Multi-view section
  multiView: {
    toggle: "다중 각도 촬영 (선택)",
    desc: "측면/후면/스쿼트 사진을 추가하면 더 정확한 자세 분석이 가능합니다",
    sideLabel: "측면",
    backLabel: "후면",
    squatLabel: "스쿼트",
    photoSuffix: "사진",
    sideDesc: "옆에서 전신이 보이도록",
    backDesc: "등이 보이도록 뒤에서",
    squatDesc: "스쿼트 자세로 정면에서",
  },

  // Shoe photo section
  shoe: {
    title: "신발 밑창 사진 (선택)",
    desc: "신발 뒷면/밑창 사진을 추가하면 걸음걸이 분석이 포함돼요",
    camera: "카메라",
    gallery: "갤러리",
    tip1: "자주 신는 신발의 밑창을 촬영하세요",
    tip2: "뒤꿈치 마모 부분이 잘 보이도록 촬영",
  },

  // Posture video section
  video: {
    title: "자세 분석 영상 (선택)",
    desc: "운동 영상(5초 이내)을 업로드하면 AI가 자세를 분석합니다",
    frameBadge: "영상 프레임",
    record: "촬영",
    gallery: "갤러리",
    analyzing: "자세 분석 중...",
    analyzeStart: "자세 분석 시작",
    tip1: "5초 이내의 운동 영상을 촬영/선택하세요",
    tip2: "전신이 보이는 각도에서 촬영하면 정확도가 높아집니다",
  },

  // Posture result
  posture: {
    accuracy: "정확도: %{score}/10",
    formCheck: "폼 체크",
    formHead: "머리/목",
    formSpine: "척추 정렬",
    formShoulder: "어깨",
    formHip: "골반",
    formKnee: "무릎",
    formFoot: "발 위치",
    injuryRisk: "부상 위험도",
    corrections: "교정 사항",
    goodPoints: "잘하고 있는 점",
    summary: "종합 평가",
    feedbackTitle: "자세 피드백 받기",
    trainerFeedback: "트레이너 피드백 요청",
    aiFeedback: "AI 트레이너 아테나 피드백",
    analyzeOther: "다른 영상 분석",
  },

  // Comparison section
  comparison: {
    toggle: "전/후 비교 분석",
    desc: "운동 전/후 사진을 비교하여 AI가 체형 변화를 분석합니다",
    beforeShort: "전",
    afterShort: "후",
    before: "Before",
    after: "After",
    selectFromGallery: "갤러리에서\n선택",
    analyzing: "비교 분석 중...",
    analyze: "AI 전/후 비교 분석",
    selectBoth: "전/후 사진을 모두 선택하세요",
    changeScore: "%{score}점",
    changeScoreLabel: "변화 점수",
    bodyChanges: "부위별 변화",
    upperBody: "상체",
    core: "코어/복부",
    lowerBody: "하체",
    postureChanges: "자세 변화",
    improved: "개선된 점",
    needsImprovement: "개선 필요",
    compositionEstimate: "체성분 변화 추정",
    muscle: "근육량",
    bodyFat: "체지방",
    recommendations: "추천사항",
    keepDoing: "유지할 것",
    improve: "개선할 것",
    compareAgain: "다시 비교하기",
  },

  // Height input
  height: {
    label: "키 입력 (선택사항)",
  },

  // Medical input
  medical: {
    label: "의료 증상 입력 (선택사항)",
    hint: "현재 겪고 있는 통증, 질환, 부상 이력 등을 입력하면 의료적 관점의 분석이 추가돼요",
    placeholder: "예: 허리디스크, 오른쪽 무릎 통증, 거북목, 라운드숄더, 족저근막염 등",
    warning: "AI 분석은 참고용이며 전문 의료 진단을 대체할 수 없어요",
  },

  // Analyze button
  analyze: {
    analyzing: "AI 분석 중...",
    multiView: "AI 다중 각도 분석 (%{count}장)",
    withGait: "AI 체형 + 걸음걸이 분석",
    start: "AI 분석 시작",
  },

  // Result: body type card
  result: {
    bodyMbti: "BODY MBTI",
    analyzedDate: "분석일: %{date}",
    bodyRatio: "신체 비율",
    armToHeight: "팔 / 키",
    ratioShort: "짧은편",
    ratioAvg100: "평균 1.00",
    ratioLong: "긴편",
    upperToLower: "상하체",
    ratioLower: "하체↑",
    ratioAvg10: "평균 1.0",
    ratioUpper: "상체↑",
    upperBody: "상체",
    shoulderWidth: "어깨너비",
    armLength: "팔길이",
    neckLength: "목길이",
    spineAlignment: "척추정렬",
    lowerBody: "하체",
    hipWidth: "허리너비",
    legLength: "다리길이",
    kneeAlignment: "무릎정렬",
    postureAnalysis: "자세 분석",
    overallAlignment: "전체 정렬",
    shoulderBalance: "어깨 균형",
    hipBalance: "골반 균형",
    spinalCurvature: "척추 곡선",
    summaryTitle: "종합 요약",
    newAnalysis: "새로운 분석 시작",
    recommendations: "체형 추천사항",
  },

  // Multi-view composite result
  multiViewResult: {
    title: "다중 각도 종합 분석",
    compositeScore: "%{score}점",
    compositeScoreLabel: "종합 자세 점수 (100점 만점)",
    sideTitle: "측면 분석",
    forwardHead: "거북목",
    roundedShoulders: "라운드숄더",
    anteriorPelvicTilt: "골반 전방경사",
    spinalCurve: "척추 곡선",
    backTitle: "후면 분석",
    scoliosis: "척추 측만",
    scapularWinging: "견갑골 날개",
    shoulderAsymmetry: "어깨 비대칭",
    pelvicAsymmetry: "골반 비대칭",
    detected: "감지",
    normal: "정상",
    squatTitle: "스쿼트 분석",
    kneeValgus: "무릎 내전",
    squatDepth: "스쿼트 깊이",
    hipMobility: "고관절",
    ankleMobility: "발목",
    balance: "균형",
    priorityCorrections: "우선 교정 사항",
    correctionExercise: "교정 운동: %{exercise}",
  },

  // Gait analysis
  gait: {
    headerTitle: "걸음걸이 분석",
    headerDesc: "신발 마모 패턴 기반 보행 분석",
    wearPatternTitle: "신발 마모 패턴",
    gaitTypeTitle: "보행 유형",
    footAlignmentTitle: "발 정렬 상태",
    archType: "아치 유형",
    ankleAlignment: "발목 정렬",
    toe: "발가락",
    bodyImpactTitle: "걸음걸이가 신체에 미치는 영향",
    kneeImpact: "무릎 영향",
    hipImpact: "골반 영향",
    spineImpact: "척추 영향",
    recommendTitle: "걸음걸이 교정 추천",
  },

  // Shoe size estimate
  shoeSize: {
    title: "신발 사이즈 측정",
    widthLabel: "발볼 %{width}",
    rangeLabel: "범위: %{range}",
    footLength: "발 길이",
    footWidth: "발 너비",
  },

  // Shoe recommendations
  shoeRec: {
    headerTitle: "맞춤 신발 추천",
    headerDescFallback: "보행 패턴 기반 User-Item Matching",
    matchingTitle: "매칭 분석",
    tabCurrent: "현재 보행",
    tabAfter: "교정 후",
    correctionTimeline: "예상 교정 기간: %{timeline}",
    correctedGait: "교정 후 보행: %{gait}",
    categoryDaily: "일상 신발",
    categoryWorkout: "운동화",
    empty: "해당 카테고리의 추천 신발이 없어요.",
    archSupport: "아치 지지",
    cushioning: "쿠셔닝",
    stability: "안정성",
  },

  // Prediction
  prediction: {
    headerTitle: "미래 예측",
    photoDateInfo: "촬영일: %{date} (%{days}일 전)",
    currentEstimate: "현재 추정",
    exerciseImpact: "운동 효과 분석",
    byPeriod: "기간별 예측",
    threeMonths: "3개월 후",
    sixMonths: "6개월 후",
    oneYear: "1년 후",
    achievableGoals: "달성 가능 목표",
    riskFactors: "주의 위험 요소",
  },

  // Latest research
  research: {
    headerTitle: "최신 연구 기반 제안",
    headerDesc: "최근 피트니스/스포츠과학 연구 트렌드",
    techniquesTitle: "추천 최신 기술",
    trendingTitle: "트렌드 운동",
    nutritionTitle: "영양 팁",
  },

  // Medical analysis result
  medicalResult: {
    title: "의료 증상 분석",
    symptomAssessment: "증상 평가",
    bodyStructureImpact: "체형 구조 영향",
    musculoskeletalRisks: "근골격계 위험 요소",
    exerciseWarnings: "운동 주의사항",
    alternative: "대안: %{alternative}",
    rehabExercises: "재활/교정 운동",
    lifestyleAdvice: "생활습관 조언",
  },

  // ===== Display-time mapping for stored/AI-returned Korean values =====
  severity: {
    "정상": "정상",
    "경미": "경미",
    "중등": "중등",
    "심각": "심각",
  },
  wearPatternType: {
    "정상": "정상",
    "내측마모": "내측마모",
    "외측마모": "외측마모",
    "뒤꿈치마모": "뒤꿈치마모",
    "앞꿈치마모": "앞꿈치마모",
    "불균형마모": "불균형마모",
  },
  level: {
    "낮음": "낮음",
    "보통": "보통",
    "높음": "높음",
  },
  priority: {
    "높음": "높음",
    "중간": "중간",
    "보통": "보통",
    "낮음": "낮음",
  },
  change: {
    "개선": "개선",
    "유지": "유지",
    "악화": "악화",
    "감지": "감지",
  },
  ageGroup: {
    "청소년": "청소년",
    "성인": "성인",
  },
  gender: {
    "남성": "남성",
    "여성": "여성",
    "판단불가": "판단불가",
  },

  // ===== Fitness State Vector screen (fitness-state.tsx) =====
  fitness: {
    screenTitle: "피트니스 상태 벡터",
    alertErrorTitle: "오류",
    analysisFailed: "분석에 실패했어요.",
    serverFailed: "서버 연결에 실패했어요.",
    scoreUnit: "%{score}점",

    introTitle: "AI 통합 피트니스 분석",
    introDesc: "체형 분석, 보행 분석, 자세 분석, 운동 기록, 컨디션 데이터를\nAI가 종합 분석하여 맞춤형 운동 추천을 제공합니다.",
    dataCheckTitle: "분석에 사용되는 데이터",
    dataBodyAnalysis: "체형 분석 (전신/신발 사진)",
    dataPostureAnalysis: "자세 분석 (영상 프레임)",
    dataExerciseHistory: "운동 기록 (PT/개인)",
    dataConditionCheck: "컨디션 체크",
    dataTrainerLinked: "트레이너 연결",
    dataCheckNote: "데이터가 많을수록 더 정확한 분석이 가능합니다.\n데이터가 없어도 기본 분석을 제공합니다.",
    startAnalysis: "통합 분석 시작",

    loading: "다중 모달 데이터 분석 중...",
    loadingSub: "체형 + 보행 + 자세 + 운동 + 컨디션 종합 분석",

    tabOverview: "종합",
    tabWeekly: "주간계획",
    tabCorrection: "교정",
    tabPrediction: "예측",

    // Radar labels
    radarBodyShape: "체형",
    radarPosture: "자세",
    radarFitness: "운동습관",
    radarCondition: "컨디션",
    radarBalance: "균형",

    compositeScore: "종합 점수 분석",
    bodyAnalysis: "체형 분석",
    bodyScore: "체형 점수",
    postureState: "자세 상태",
    overallPosture: "전체 자세",
    spineAlignment: "척추 정렬",
    shoulderBalance: "어깨 균형",
    hipBalance: "골반 균형",
    gaitAnalysis: "보행 분석",
    gaitType: "보행 유형",
    footArch: "발 아치",
    gaitScore: "보행 점수",
    exerciseHabits: "운동 습관",
    trainingFrequency: "운동 빈도",
    level: "수준",
    consistency: "꾸준함",
    neglectedParts: "부족 부위: %{parts}",
    conditionRecovery: "컨디션 & 회복",
    overallCondition: "전체 컨디션",
    sleepQuality: "수면 질",
    fatigue: "피로도",
    motivation: "동기부여",
    recovery: "회복력",
    trend: "추세: %{trend}",
    injuryRisk: "부상 위험도",
    overallInjuryRisk: "전체 부상 위험",
    immediateActions: "즉시 실행 항목",
    nutritionPlan: "영양 계획",
    calories: "칼로리",
    protein: "단백질",
    carbs: "탄수화물",
    fat: "지방",
    trainerNotes: "트레이너 연계 분석",

    weeklyTitle: "AI 맞춤 주간 운동 계획",
    weeklyDesc: "체형, 자세, 보행 데이터를 종합하여 최적화된 주간 루틴입니다.",
    days: ["월요일", "화요일", "수요일", "목요일", "금요일", "토요일", "일요일"],

    postureCorrection: "자세 교정 프로그램",
    correctionExercise: "교정 운동",
    gaitCorrection: "보행 교정 프로그램",
    shoeTip: "신발 추천",
    supplements: "보충제 추천",

    predictionTitle: "체형 & 체력 변화 예측",
    afterOneMonth: "1개월 후",
    afterThreeMonths: "3개월 후",
    afterSixMonths: "6개월 후",
    milestones: "달성 목표 마일스톤",

    reanalyze: "다시 분석",

    // Display-time mapping for stored/AI-returned Korean values
    trendValue: {
      "상승": "상승",
      "하강": "하강",
      "유지": "유지",
    },
    intensity: {
      "높음": "높음",
      "보통": "보통",
      "낮음": "낮음",
    },
  },
};
