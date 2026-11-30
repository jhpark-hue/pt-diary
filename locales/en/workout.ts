export default {
  // ── active-workout: elapsed time format ──
  duration: {
    hoursMinutes: "%{hours}h %{minutes}m",
    hours: "%{hours}h",
    minutes: "%{minutes}m",
    lessThanMinute: "Under 1 min",
  },

  // ── Voice guide ──
  voiceGuide: {
    unavailableTitle: "Notice",
    unavailableMessage: "No voice guide is available for this exercise.",
    playing: "Playing",
    label: "Voice Guide",
  },

  // ── Video recording ──
  video: {
    mobileOnlyTitle: "Notice",
    mobileOnlyMessage: "Video recording is only available on mobile devices.",
    recordBtn: "Record Video",
    completedTitle: "Recording Done — %{name}",
    recorded: "Video recorded",
    fallbackName: "Workout",
  },

  // ── Trainer review request ──
  trainer: {
    requestDoneTitle: "Request Sent",
    requestDoneMessage:
      "Your posture feedback request has been sent to your trainer.\nWe'll notify you when feedback arrives.",
    confirm: "OK",
    requestFailed: "Failed to send feedback request.",
    errorTitle: "Error",
    noTrainer: "No connected trainer.\nPlease connect with a trainer first.",
    btn: "Request Trainer Review",
    submitting: "Sending...",
  },

  // ── Posture feedback section ──
  feedback: {
    sectionTitle: "Get Posture Feedback",
    aiAnalyzing: "Analyzing...",
    aiDone: "Analysis Done",
    aiBtn: "AI Athena Posture Analysis",
  },

  // ── AI posture analysis ──
  posture: {
    errorTitle: "Error",
    frameWebUnsupported: "Frame extraction isn't supported on web.\nPlease use the mobile app.",
    frameFailed: "Failed to extract video frames.",
    noResult: "Couldn't get posture analysis results.",
    analysisFailed: "AI posture analysis failed.",
    resultTitle: "AI Posture Analysis Result",
    exerciseDetected: "Detected exercise: %{name}",
    accuracy: "Accuracy",
    corrections: "Corrections",
    goodPoints: "What You Did Well",
    injuryRisk: "Injury Risk",
    riskLevel: "Risk: %{level} (%{score}/10)",
  },

  // ── Preview / camera ──
  camera: {
    permissionRequired: "Camera permission required",
    allowPermission: "Allow Permission",
    cancel: "Cancel",
    notFound: "Camera not found",
    reRecord: "Re-record",
    confirm: "Done",
  },

  // ── End workout ──
  end: {
    confirmMessage: "End this workout?",
    title: "End Workout",
    close: "Cancel",
    end: "End",
  },

  // ── Workout saved alert ──
  saved: {
    title: "Workout Saved",
    message:
      "%{location} %{label} was automatically saved to your personal records.\n\nDuration: %{time}\nCompleted: %{completed}/%{total}\nStrength exercises: %{count}",
  },

  // ── Location labels ──
  // ── Stored record / message text ──
  report: {
    routineSummary: "[%{location}] %{label} (%{duration}) done · %{completed}/%{total} items",
    outdoorSummary: "[Outdoor] %{mode} %{distance} · %{time} · %{calories}",
    outdoorMode: {
      walking: "Walking",
      running: "Running",
      hiking: "Hiking",
    },
  },
  message: {
    trainerReviewRequest: "Please check my form on \"%{step}\" from the %{routine} routine.",
    aiPostureAnalysis: "AI posture analysis: %{step}",
  },

  location: {
    home: "Home",
    gym: "Gym",
  },

  // ── Loading / error states ──
  loading: "Loading routine...",
  notFound: "Routine not found",

  // ── Workout steps ──
  steps: {
    title: "AI Recommended: 1-Hour Routine",
    typeCardio: "Cardio",
    typeStretch: "Stretch",
    typeStrength: "Strength",
    restBetweenSets: "Rest between sets %{rest} × %{sets}",
    rest: "Rest %{rest}",
  },

  // ── Countdown ──
  countdown: {
    ready: "Get ready!",
    skip: "Skip",
  },

  // ── exercise-list: day-of-week labels (Sun~Sat) ──
  dayNames: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],

  // ── Date range filter ──
  range: {
    all: "All",
    allView: "View All",
    apply: "Apply",
    selectStart: "Select a start date",
    selectEnd: "Select an end date",
    monthTitle: "%{month}/%{year}",
    today: "Today",
  },

  // ── Duration format ──
  durationLabel: {
    hoursMinutes: "%{hours}h %{minutes}m",
    hours: "%{hours}h",
    minutes: "%{minutes}m",
  },

  // ── Delete ──
  delete: {
    title: "Delete",
    message: "Delete this workout record?",
    close: "Cancel",
    delete: "Delete",
  },

  // ── List screen ──
  list: {
    title: "All Workout Records",
    emptyFilteredTitle: "No records for this period",
    emptyTitle: "No workout records",
    emptyFilteredSub: "Try selecting a different period",
    emptySub: "Tap + to log a workout",
    loadingMore: "Loading more…",
  },

  // ── Workout card metrics ──
  metric: {
    exerciseTime: "Duration",
    exerciseType: "Exercises",
    totalWeight: "Total Weight",
    volumeValue: "%{volume}kg",
  },
};
