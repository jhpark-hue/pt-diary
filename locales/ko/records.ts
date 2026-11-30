export default {
  // 요일 표시 (일~토)
  dayNames: ["일", "월", "화", "수", "목", "금", "토"],

  // 컨디션 라벨 (1=매우 나쁨 ~ 5=매우 좋음)
  condition: {
    veryBad: "매우 나쁨",
    bad: "나쁨",
    normal: "보통",
    good: "좋음",
    veryGood: "매우 좋음",
  },

  // 근육통 라벨 (1=양호 ~ 4=심함)
  soreness: {
    fine: "양호",
    slight: "약간",
    moderate: "중간",
    severe: "심함",
  },

  todayWorkout: "오늘의 운동",
  todayCondition: "오늘의 컨디션",
  seeAll: "전체 기록보기",
  emptyWorkout: "오늘의 운동을 기록해보세요.",
  addWorkout: "+운동 기록하기",
  emptyCondition: "오늘 컨디션을 체크해보세요.",
  addCondition: "+컨디션 체크",

  report: {
    title: "운동 리포트",
    subtitle: "누적된 데이터로 변화를 확인해보세요.",
    totalWorkouts: "총 운동 횟수",
    totalVolume: "총 볼륨 (kg)",
    conditionChecks: "컨디션 체크",
  },

  card: {
    exerciseTime: "운동시간",
    exerciseType: "운동종목",
    totalWeight: "총 중량",
    othersCount: "%{name} 외 %{count}개",
    condition: "컨디션",
    soreness: "근육통",
    sorenessArea: "근육통 부위",
    moreParts: "%{label} +%{count}",
  },

  // 저장된 데이터 값의 표시용 매핑 (ko는 원본 그대로 사용)
  durationUnit: {
    min: "분",
    hr: "시간",
  },

  chart: {
    noData: "데이터가 없어요",
    stat: {
      recent: "최근",
      max: "최고",
      min: "최저",
      avg: "평균",
      total: "총합",
    },
    tabs: {
      volume: "볼륨",
      weight: "체중",
      bodyComp: "체성분",
      condition: "컨디션",
      frequency: "빈도",
    },
    label: {
      volume: "운동 볼륨 추이 (kg)",
      weight: "체중 변화 (kg)",
      bodyComp: "체성분 변화",
      condition: "컨디션 점수 추이",
      frequency: "주간 운동 빈도 (회)",
    },
    legend: {
      skeletalMuscle: "골격근량 (kg)",
      bodyFat: "체지방률 (%)",
    },
    unit: {
      point: "점",
      count: "회",
    },
    insight: {
      volumeUp: "지난 운동 대비 볼륨이 %{diff}kg 늘었어요. 꾸준히 성장하고 있어요!",
      volumeDown: "지난 운동 대비 볼륨이 %{diff}kg 줄었어요. 컨디션을 점검해 보세요.",
      volumeSame: "운동 볼륨을 잘 유지하고 있어요!",
      weightStable: "체중을 안정적으로 유지하고 있어요.",
      weightUp: "첫 기록 대비 %{diff}kg 늘었어요.",
      weightDown: "첫 기록 대비 %{diff}kg 줄었어요.",
      conditionGood: "최근 컨디션이 평균(%{avg}) 이상으로 좋은 상태입니다.",
      conditionBad: "최근 컨디션이 평균(%{avg}) 이하입니다. 충분한 휴식을 권장합니다.",
      frequency: "주당 평균 %{avg}회 운동하고 있습니다. %{tip}",
      frequencyTipGood: "꾸준히 잘하고 있어요!",
      frequencyTipMore: "주 3회 이상을 목표로 해보세요!",
    },
  },
};
