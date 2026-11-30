export default {
  // Day-of-week labels (Sun~Sat)
  dayNames: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],

  // Condition labels (1=very bad ~ 5=very good)
  condition: {
    veryBad: "Very Bad",
    bad: "Bad",
    normal: "Fair",
    good: "Good",
    veryGood: "Very Good",
  },

  // Soreness labels (1=fine ~ 4=severe)
  soreness: {
    fine: "Fine",
    slight: "Slight",
    moderate: "Moderate",
    severe: "Severe",
  },

  todayWorkout: "Today's Workout",
  todayCondition: "Today's Condition",
  seeAll: "See all records",
  emptyWorkout: "Log today's workout.",
  addWorkout: "+Log Workout",
  emptyCondition: "Check your condition today.",
  addCondition: "+Condition Check",

  report: {
    title: "Workout Report",
    subtitle: "Track your progress with accumulated data.",
    totalWorkouts: "Total Workouts",
    totalVolume: "Total Volume (kg)",
    conditionChecks: "Condition Checks",
  },

  card: {
    exerciseTime: "Duration",
    exerciseType: "Exercises",
    totalWeight: "Total Weight",
    othersCount: "%{name} +%{count} more",
    condition: "Condition",
    soreness: "Soreness",
    sorenessArea: "Sore Area",
    moreParts: "%{label} +%{count}",
  },

  // Display-time mapping for stored data values (best-effort; falls back to original)
  exerciseName: {
    "스쿼트": "Squat",
    "와이드 스쿼트": "Wide Squat",
    "벤치프레스": "Bench Press",
    "인클라인 덤벨프레스": "Incline Dumbbell Press",
    "랫풀다운": "Lat Pulldown",
    "데드리프트": "Deadlift",
    "숄더프레스": "Shoulder Press",
    "덤벨 숄더프레스": "Dumbbell Shoulder Press",
    "레그프레스": "Leg Press",
    "레그 프레스": "Leg Press",
    "푸시업": "Push-up",
    "다이아몬드 푸시업": "Diamond Push-up",
    "핸드스탠드 푸시업": "Handstand Push-up",
    "런지": "Lunge",
    "바벨 로우": "Barbell Row",
    "시티드 로우": "Seated Row",
    "풀업": "Pull-up",
    "마운틴 클라이머": "Mountain Climber",
    "버피": "Burpee",
    "버피 오버 바": "Burpee Over Bar",
    "월볼 스로우": "Wall Ball Throw",
    "클린 앤 저크": "Clean and Jerk",
    "더블언더 줄넘기": "Double Under",
    "러닝머신": "Treadmill",
    "폼롤러 릴리즈": "Foam Roller Release",
  },

  musclePart: {
    "가슴": "Chest",
    "승모근": "Traps",
    "광배근": "Lats",
    "전삼각근": "Front Delts",
    "측삼각근": "Side Delts",
    "후삼각근": "Rear Delts",
    "상완이두근": "Biceps",
    "상완삼두근": "Triceps",
    "대퇴사두근": "Quads",
    "대퇴이두근": "Hamstrings",
    "둔근": "Glutes",
    "내전근": "Adductors",
    "복근": "Abs",
    "허리": "Lower Back",
    "종아리": "Calves",
    "등": "Back",
    "어깨": "Shoulders",
    "팔": "Arms",
    "앞다리": "Quads",
    "뒷다리": "Hamstrings",
  },

  // Duration unit mapping (e.g. "70분" -> "70 min", "7시간" -> "7 hr")
  durationUnit: {
    min: "min",
    hr: "hr",
  },

  chart: {
    noData: "No data yet",
    stat: {
      recent: "Recent",
      max: "Max",
      min: "Min",
      avg: "Avg",
      total: "Total",
    },
    tabs: {
      volume: "Volume",
      weight: "Weight",
      bodyComp: "Body Comp",
      condition: "Condition",
      frequency: "Frequency",
    },
    label: {
      volume: "Volume Trend (kg)",
      weight: "Weight Change (kg)",
      bodyComp: "Body Composition",
      condition: "Condition Score Trend",
      frequency: "Weekly Workout Frequency",
    },
    legend: {
      skeletalMuscle: "Muscle Mass (kg)",
      bodyFat: "Body Fat (%)",
    },
    unit: {
      point: "pt",
      count: "x",
    },
    insight: {
      volumeUp: "Your volume increased %{diff}kg from last workout. Keep it up!",
      volumeDown: "Your volume dropped %{diff}kg from last workout. Check your condition.",
      volumeSame: "You're maintaining your workout volume well!",
      weightStable: "Your weight is holding steady.",
      weightUp: "Up %{diff}kg from your first record.",
      weightDown: "Down %{diff}kg from your first record.",
      conditionGood: "Your recent condition is above your average (%{avg}). Great state!",
      conditionBad: "Your recent condition is below your average (%{avg}). Get plenty of rest.",
      frequency: "You're working out %{avg} times per week on average. %{tip}",
      frequencyTipGood: "You're doing great, keep it consistent!",
      frequencyTipMore: "Aim for 3+ times a week!",
    },
  },
};
