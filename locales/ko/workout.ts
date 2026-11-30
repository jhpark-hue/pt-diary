export default {
  // ── active-workout: 경과 시간 포맷 ──
  duration: {
    hoursMinutes: "%{hours}시간 %{minutes}분",
    hours: "%{hours}시간",
    minutes: "%{minutes}분",
    lessThanMinute: "1분 미만",
  },

  // ── 음성 가이드 ──
  voiceGuide: {
    unavailableTitle: "알림",
    unavailableMessage: "해당 운동의 음성 가이드가 준비되지 않았습니다.",
    playing: "재생중",
    label: "음성가이드",
  },

  // ── 영상 촬영 ──
  video: {
    mobileOnlyTitle: "알림",
    mobileOnlyMessage: "영상 촬영은 모바일 기기에서만 이용 가능합니다.",
    recordBtn: "영상촬영",
    completedTitle: "촬영 완료 — %{name}",
    recorded: "영상이 촬영되었습니다",
    fallbackName: "운동",
  },

  // ── 트레이너 검토 요청 ──
  trainer: {
    requestDoneTitle: "요청 완료",
    requestDoneMessage:
      "트레이너에게 자세 피드백 요청이 전송되었습니다.\n피드백이 도착하면 알려드릴게요.",
    confirm: "확인",
    requestFailed: "피드백 요청에 실패했어요.",
    errorTitle: "오류",
    noTrainer: "연결된 트레이너가 없어요.\n트레이너와 연동 후 이용해 주세요.",
    btn: "트레이너 검토 요청",
    submitting: "전송 중...",
  },

  // ── 자세 피드백 섹션 ──
  feedback: {
    sectionTitle: "자세 피드백 받기",
    aiAnalyzing: "AI 분석 중...",
    aiDone: "AI 분석 완료",
    aiBtn: "AI 아테나 자세 분석",
  },

  // ── AI 자세 분석 ──
  posture: {
    errorTitle: "오류",
    frameWebUnsupported: "웹에서는 영상 프레임 추출이 지원되지 않아요.\n모바일에서 이용해 주세요.",
    frameFailed: "영상 프레임 추출에 실패했어요.",
    noResult: "자세 분석 결과를 받지 못했어요.",
    analysisFailed: "AI 자세 분석에 실패했어요.",
    resultTitle: "AI 자세 분석 결과",
    exerciseDetected: "감지된 운동: %{name}",
    accuracy: "정확도",
    corrections: "교정 사항",
    goodPoints: "잘 된 부분",
    injuryRisk: "부상 위험",
    riskLevel: "위험도: %{level} (%{score}/10)",
  },

  // ── 촬영 미리보기 / 카메라 ──
  camera: {
    permissionRequired: "카메라 권한이 필요합니다",
    allowPermission: "권한 허용",
    cancel: "취소",
    notFound: "카메라를 찾을 수 없습니다",
    reRecord: "다시 촬영",
    confirm: "확인",
  },

  // ── 운동 종료 ──
  end: {
    confirmMessage: "운동을 종료할까요?",
    title: "운동 종료",
    close: "닫기",
    end: "종료",
  },

  // ── 운동 기록 저장 완료 알림 ──
  saved: {
    title: "운동 기록 저장 완료",
    message:
      "%{location} %{label}이 개인운동기록에 자동 저장되었습니다.\n\n운동 시간: %{time}\n완료 항목: %{completed}/%{total}개\n근력 운동: %{count}종목",
  },

  // ── 위치 라벨 ──
  location: {
    home: "홈",
    gym: "헬스장",
  },

  // ── 저장되는 기록/메시지 문구 ──
  report: {
    routineSummary: "[%{location}] %{label} (%{duration}) 완료 · %{completed}/%{total}개 항목",
    outdoorSummary: "[야외] %{mode} %{distance} · %{time} · %{calories}",
    outdoorMode: {
      walking: "걷기",
      running: "러닝",
      hiking: "등산",
    },
  },
  message: {
    trainerReviewRequest: "%{routine} 루틴 중 \"%{step}\" 동작의 자세를 확인해 주세요.",
    aiPostureAnalysis: "AI 자세 분석: %{step}",
  },

  // ── 로딩 / 에러 상태 ──
  loading: "루틴을 불러오는 중...",
  notFound: "루틴을 찾을 수 없어요",

  // ── 운동 단계 ──
  steps: {
    title: "AI 추천: 1시간 루틴",
    typeCardio: "유산소",
    typeStretch: "스트레칭",
    typeStrength: "근력",
    restBetweenSets: "세트 간 휴식 %{rest} × %{sets}회",
    rest: "휴식 %{rest}",
  },

  // ── 카운트다운 ──
  countdown: {
    ready: "준비하세요!",
    skip: "건너뛰기",
  },

  // ── exercise-list: 요일 라벨 (일~토) ──
  dayNames: ["일", "월", "화", "수", "목", "금", "토"],

  // ── 기간 필터 ──
  range: {
    all: "전체",
    allView: "전체 보기",
    apply: "적용",
    selectStart: "시작 날짜를 선택하세요",
    selectEnd: "종료 날짜를 선택하세요",
    monthTitle: "%{year}년 %{month}월",
    today: "오늘",
  },

  // ── 소요 시간 포맷 ──
  durationLabel: {
    hoursMinutes: "%{hours}시간 %{minutes}분",
    hours: "%{hours}시간",
    minutes: "%{minutes}분",
  },

  // ── 삭제 ──
  delete: {
    title: "삭제",
    message: "이 운동기록을 삭제할까요?",
    close: "닫기",
    delete: "삭제",
  },

  // ── 목록 화면 ──
  list: {
    title: "전체 운동기록",
    emptyFilteredTitle: "해당 기간에 운동기록이 없어요",
    emptyTitle: "운동기록이 없어요",
    emptyFilteredSub: "다른 기간을 선택해 보세요",
    emptySub: "+ 버튼을 눌러 운동을 기록하세요",
    loadingMore: "더 불러오는 중…",
  },

  // ── 운동 카드 지표 ──
  metric: {
    exerciseTime: "운동시간",
    exerciseType: "운동종목",
    totalWeight: "총 중량",
    volumeValue: "%{volume}kg",
  },
};
