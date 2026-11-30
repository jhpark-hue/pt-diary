export default {
  // ===== AI Body Analysis screen (ai-analysis.tsx) =====
  screenTitle: "AI Body Analysis",

  // Body type names (BODY MBTI)
  bodyTypeNames: {
    I: "Type I (Balanced Slim)",
    V: "Type V (Inverted Triangle)",
    A: "Type A (Triangle)",
    H: "Type H (Straight)",
    X: "Type X (Hourglass)",
    O: "Type O (Round)",
  },

  // Stored feedback-request messages (sent to server)
  feedbackMsg: {
    trainerPostureRequest:
      "Requesting posture feedback on a video taken in AI Body Analysis.\nAI grade: %{grade} (%{score}/10)",
    aiPostureRequest: "Requesting AI posture feedback on a video taken in AI Body Analysis.",
    fallbackExerciseName: "Posture Analysis",
  },

  // Alerts
  alert: {
    permissionTitle: "Permission Required",
    cameraPermission: "Camera access is required.\nPlease allow camera access in Settings.",
    cameraPermissionShort: "Camera access is required.",
    photoPermission: "Photo access is required.\nPlease allow photo access in Settings.",
    mediaPermission: "Photo/video access is required.",
    cameraErrorTitle: "Camera Error",
    cameraErrorMsg: "Couldn't launch the camera.\nPlease pick a photo from your gallery.",
    openGallery: "Open Gallery",
    close: "Close",
    errorTitle: "Error",
    imagePickError: "Something went wrong loading the photo. Please try again.",
    comparisonPickError: "Something went wrong loading the photo.",
    noticeTitle: "Notice",
    selectBeforeAfter: "Please select both Before and After photos.",
    comparisonFailed: "Comparison analysis failed.",
    comparisonError: "An error occurred during AI comparison. Please try again.",
    selectFullBody: "Please select a full-body photo first.",
    analysisFailed: "Analysis failed.",
    analysisError: "An error occurred during AI analysis. Please try again.",
    frameExtractError: "Couldn't extract frames from the video.",
    videoPickError: "Something went wrong loading the video. Please try again.",
    selectVideo: "Please select a workout video first.",
    postureFailed: "Posture analysis failed.",
    postureError: "An error occurred during posture analysis. Please try again.",
    requestDoneTitle: "Request Sent",
    trainerFeedbackSent: "Your posture feedback request was sent to your trainer.\nYou can check it in Posture Feedback History.",
    viewFeedback: "View Feedback History",
    confirm: "OK",
    noTrainer: "No linked trainer.\nPlease link a trainer to use this.",
    feedbackRequestFailed: "Failed to send the feedback request.",
    aiFeedbackDoneTitle: "AI Feedback Ready",
    aiFeedbackSaved: "Your AI trainer's posture feedback was saved.\nYou can check it in Posture Feedback History.",
    aiFeedbackSaveFailed: "Failed to save AI feedback.",
  },

  // Server-bound default value used in requests
  postureAnalysisLabel: "Posture Analysis",

  // Intro card
  intro: {
    title: "AI Body Analysis",
    desc: "Take or select a full-body photo and\nAI analyzes your body type, posture, and proportions,\nthen predicts future changes",
    tipFront: "Front photo showing your full body",
    tipClothes: "Fitted clothing recommended",
    tipLight: "Bright, even lighting",
    tipBackground: "Plain background recommended",
  },

  // Exercise data banner
  exerciseDataBanner: "%{count} workout records included in the analysis",

  // Full body photo section
  fullBody: {
    title: "Full-Body Photo (Required)",
    photoDate: "Taken: %{date}",
    camera: "Camera",
    gallery: "Gallery",
  },

  // Multi-view section
  multiView: {
    toggle: "Multi-Angle Photos (Optional)",
    desc: "Adding side/back/squat photos enables more accurate posture analysis",
    sideLabel: "Side",
    backLabel: "Back",
    squatLabel: "Squat",
    photoSuffix: "Photo",
    sideDesc: "Full body visible from the side",
    backDesc: "From behind, showing your back",
    squatDesc: "Front view in a squat position",
  },

  // Shoe photo section
  shoe: {
    title: "Shoe Sole Photo (Optional)",
    desc: "Add a photo of your shoe back/sole to include gait analysis",
    camera: "Camera",
    gallery: "Gallery",
    tip1: "Photograph the sole of shoes you wear often",
    tip2: "Make sure the heel wear area is clearly visible",
  },

  // Posture video section
  video: {
    title: "Posture Analysis Video (Optional)",
    desc: "Upload a workout video (under 5 sec) and AI analyzes your form",
    frameBadge: "Video Frame",
    record: "Record",
    gallery: "Gallery",
    analyzing: "Analyzing posture...",
    analyzeStart: "Start Posture Analysis",
    tip1: "Record/select a workout video under 5 seconds",
    tip2: "Filming from an angle showing your full body improves accuracy",
  },

  // Posture result
  posture: {
    accuracy: "Accuracy: %{score}/10",
    formCheck: "Form Check",
    formHead: "Head/Neck",
    formSpine: "Spine Alignment",
    formShoulder: "Shoulders",
    formHip: "Hips",
    formKnee: "Knees",
    formFoot: "Foot Position",
    injuryRisk: "Injury Risk",
    corrections: "Corrections",
    goodPoints: "What You're Doing Well",
    summary: "Overall Assessment",
    feedbackTitle: "Get Posture Feedback",
    trainerFeedback: "Request Trainer Feedback",
    aiFeedback: "AI Trainer Athena Feedback",
    analyzeOther: "Analyze Another Video",
  },

  // Comparison section
  comparison: {
    toggle: "Before/After Comparison",
    desc: "Compare before/after photos and AI analyzes your body changes",
    beforeShort: "B",
    afterShort: "A",
    before: "Before",
    after: "After",
    selectFromGallery: "Select from\nGallery",
    analyzing: "Comparing...",
    analyze: "AI Before/After Comparison",
    selectBoth: "Select both before and after photos",
    changeScore: "%{score} pts",
    changeScoreLabel: "Change Score",
    bodyChanges: "Changes by Area",
    upperBody: "Upper Body",
    core: "Core/Abs",
    lowerBody: "Lower Body",
    postureChanges: "Posture Changes",
    improved: "Improvements",
    needsImprovement: "Needs Improvement",
    compositionEstimate: "Estimated Body Composition Change",
    muscle: "Muscle Mass",
    bodyFat: "Body Fat",
    recommendations: "Recommendations",
    keepDoing: "Keep Doing",
    improve: "Improve",
    compareAgain: "Compare Again",
  },

  // Height input
  height: {
    label: "Height (Optional)",
  },

  // Medical input
  medical: {
    label: "Medical Symptoms (Optional)",
    hint: "Enter current pain, conditions, or injury history to add a medical perspective to the analysis",
    placeholder: "e.g. herniated disc, right knee pain, forward head, rounded shoulders, plantar fasciitis",
    warning: "AI analysis is for reference only and cannot replace professional medical diagnosis",
  },

  // Analyze button
  analyze: {
    analyzing: "Analyzing...",
    multiView: "AI Multi-Angle Analysis (%{count} photos)",
    withGait: "AI Body + Gait Analysis",
    start: "Start AI Analysis",
  },

  // Result: body type card
  result: {
    bodyMbti: "BODY MBTI",
    analyzedDate: "Analyzed: %{date}",
    bodyRatio: "Body Proportions",
    armToHeight: "Arm / Height",
    ratioShort: "Short",
    ratioAvg100: "Avg 1.00",
    ratioLong: "Long",
    upperToLower: "Upper/Lower",
    ratioLower: "Lower↑",
    ratioAvg10: "Avg 1.0",
    ratioUpper: "Upper↑",
    upperBody: "Upper Body",
    shoulderWidth: "Shoulder Width",
    armLength: "Arm Length",
    neckLength: "Neck Length",
    spineAlignment: "Spine Alignment",
    lowerBody: "Lower Body",
    hipWidth: "Hip Width",
    legLength: "Leg Length",
    kneeAlignment: "Knee Alignment",
    postureAnalysis: "Posture Analysis",
    overallAlignment: "Overall Alignment",
    shoulderBalance: "Shoulder Balance",
    hipBalance: "Hip Balance",
    spinalCurvature: "Spinal Curve",
    summaryTitle: "Overall Summary",
    newAnalysis: "Start New Analysis",
    recommendations: "Body Recommendations",
  },

  // Multi-view composite result
  multiViewResult: {
    title: "Multi-Angle Composite Analysis",
    compositeScore: "%{score} pts",
    compositeScoreLabel: "Composite Posture Score (out of 100)",
    sideTitle: "Side Analysis",
    forwardHead: "Forward Head",
    roundedShoulders: "Rounded Shoulders",
    anteriorPelvicTilt: "Anterior Pelvic Tilt",
    spinalCurve: "Spinal Curve",
    backTitle: "Back Analysis",
    scoliosis: "Scoliosis",
    scapularWinging: "Scapular Winging",
    shoulderAsymmetry: "Shoulder Asymmetry",
    pelvicAsymmetry: "Pelvic Asymmetry",
    detected: "Detected",
    normal: "Normal",
    squatTitle: "Squat Analysis",
    kneeValgus: "Knee Valgus",
    squatDepth: "Squat Depth",
    hipMobility: "Hips",
    ankleMobility: "Ankles",
    balance: "Balance",
    priorityCorrections: "Priority Corrections",
    correctionExercise: "Corrective Exercise: %{exercise}",
  },

  // Gait analysis
  gait: {
    headerTitle: "Gait Analysis",
    headerDesc: "Gait analysis based on shoe wear pattern",
    wearPatternTitle: "Shoe Wear Pattern",
    gaitTypeTitle: "Gait Type",
    footAlignmentTitle: "Foot Alignment",
    archType: "Arch Type",
    ankleAlignment: "Ankle Alignment",
    toe: "Toes",
    bodyImpactTitle: "How Your Gait Affects Your Body",
    kneeImpact: "Knee Impact",
    hipImpact: "Hip Impact",
    spineImpact: "Spine Impact",
    recommendTitle: "Gait Correction Recommendations",
  },

  // Shoe size estimate
  shoeSize: {
    title: "Shoe Size Estimate",
    widthLabel: "Width %{width}",
    rangeLabel: "Range: %{range}",
    footLength: "Foot Length",
    footWidth: "Foot Width",
  },

  // Shoe recommendations
  shoeRec: {
    headerTitle: "Personalized Shoe Recommendations",
    headerDescFallback: "User-Item Matching based on gait pattern",
    matchingTitle: "Matching Analysis",
    tabCurrent: "Current Gait",
    tabAfter: "After Correction",
    correctionTimeline: "Est. correction period: %{timeline}",
    correctedGait: "Gait after correction: %{gait}",
    categoryDaily: "Everyday Shoes",
    categoryWorkout: "Athletic Shoes",
    empty: "No recommended shoes in this category.",
    archSupport: "Arch Support",
    cushioning: "Cushioning",
    stability: "Stability",
  },

  // Prediction
  prediction: {
    headerTitle: "Future Prediction",
    photoDateInfo: "Taken: %{date} (%{days} days ago)",
    currentEstimate: "Current Estimate",
    exerciseImpact: "Exercise Impact Analysis",
    byPeriod: "Prediction by Period",
    threeMonths: "In 3 Months",
    sixMonths: "In 6 Months",
    oneYear: "In 1 Year",
    achievableGoals: "Achievable Goals",
    riskFactors: "Risk Factors to Watch",
  },

  // Latest research
  research: {
    headerTitle: "Suggestions from Latest Research",
    headerDesc: "Recent fitness/sports science research trends",
    techniquesTitle: "Recommended Latest Techniques",
    trendingTitle: "Trending Exercises",
    nutritionTitle: "Nutrition Tips",
  },

  // Medical analysis result
  medicalResult: {
    title: "Medical Symptom Analysis",
    symptomAssessment: "Symptom Assessment",
    bodyStructureImpact: "Body Structure Impact",
    musculoskeletalRisks: "Musculoskeletal Risk Factors",
    exerciseWarnings: "Exercise Precautions",
    alternative: "Alternative: %{alternative}",
    rehabExercises: "Rehab/Corrective Exercises",
    lifestyleAdvice: "Lifestyle Advice",
  },

  // ===== Display-time mapping for stored/AI-returned Korean values =====
  severity: {
    "정상": "Normal",
    "경미": "Mild",
    "중등": "Moderate",
    "심각": "Severe",
  },
  wearPatternType: {
    "정상": "Normal",
    "내측마모": "Medial Wear",
    "외측마모": "Lateral Wear",
    "뒤꿈치마모": "Heel Wear",
    "앞꿈치마모": "Forefoot Wear",
    "불균형마모": "Uneven Wear",
  },
  level: {
    "낮음": "Low",
    "보통": "Moderate",
    "높음": "High",
  },
  priority: {
    "높음": "High",
    "중간": "Medium",
    "보통": "Medium",
    "낮음": "Low",
  },
  change: {
    "개선": "Improved",
    "유지": "Maintained",
    "악화": "Worsened",
    "감지": "Detected",
  },
  ageGroup: {
    "청소년": "Teen",
    "성인": "Adult",
  },
  gender: {
    "남성": "Male",
    "여성": "Female",
    "판단불가": "Undetermined",
  },

  // ===== Fitness State Vector screen (fitness-state.tsx) =====
  fitness: {
    screenTitle: "Fitness State Vector",
    alertErrorTitle: "Error",
    analysisFailed: "Analysis failed.",
    serverFailed: "Failed to connect to the server.",
    scoreUnit: "%{score}",

    introTitle: "AI Integrated Fitness Analysis",
    introDesc: "AI comprehensively analyzes your body, gait, posture, workout records,\nand condition data to provide personalized workout recommendations.",
    dataCheckTitle: "Data Used in Analysis",
    dataBodyAnalysis: "Body Analysis (full-body/shoe photos)",
    dataPostureAnalysis: "Posture Analysis (video frames)",
    dataExerciseHistory: "Workout Records (PT/personal)",
    dataConditionCheck: "Condition Check",
    dataTrainerLinked: "Trainer Link",
    dataCheckNote: "More data means more accurate analysis.\nBasic analysis is provided even without data.",
    startAnalysis: "Start Integrated Analysis",

    loading: "Analyzing multi-modal data...",
    loadingSub: "Body + gait + posture + workout + condition analysis",

    tabOverview: "Overview",
    tabWeekly: "Weekly Plan",
    tabCorrection: "Correction",
    tabPrediction: "Prediction",

    // Radar labels
    radarBodyShape: "Body Type",
    radarPosture: "Posture",
    radarFitness: "Habits",
    radarCondition: "Condition",
    radarBalance: "Balance",

    compositeScore: "Composite Score Analysis",
    bodyAnalysis: "Body Analysis",
    bodyScore: "Body Score",
    postureState: "Posture State",
    overallPosture: "Overall Posture",
    spineAlignment: "Spine Alignment",
    shoulderBalance: "Shoulder Balance",
    hipBalance: "Hip Balance",
    gaitAnalysis: "Gait Analysis",
    gaitType: "Gait Type",
    footArch: "Foot Arch",
    gaitScore: "Gait Score",
    exerciseHabits: "Workout Habits",
    trainingFrequency: "Workout Frequency",
    level: "Level",
    consistency: "Consistency",
    neglectedParts: "Neglected areas: %{parts}",
    conditionRecovery: "Condition & Recovery",
    overallCondition: "Overall Condition",
    sleepQuality: "Sleep Quality",
    fatigue: "Fatigue",
    motivation: "Motivation",
    recovery: "Recovery",
    trend: "Trend: %{trend}",
    injuryRisk: "Injury Risk",
    overallInjuryRisk: "Overall Injury Risk",
    immediateActions: "Immediate Actions",
    nutritionPlan: "Nutrition Plan",
    calories: "Calories",
    protein: "Protein",
    carbs: "Carbs",
    fat: "Fat",
    trainerNotes: "Trainer-Linked Analysis",

    weeklyTitle: "AI Personalized Weekly Workout Plan",
    weeklyDesc: "A weekly routine optimized by combining body, posture, and gait data.",
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],

    postureCorrection: "Posture Correction Program",
    correctionExercise: "Corrective Exercise",
    gaitCorrection: "Gait Correction Program",
    shoeTip: "Shoe Recommendation",
    supplements: "Supplement Recommendations",

    predictionTitle: "Body & Fitness Change Prediction",
    afterOneMonth: "In 1 Month",
    afterThreeMonths: "In 3 Months",
    afterSixMonths: "In 6 Months",
    milestones: "Goal Milestones",

    reanalyze: "Re-analyze",

    // Display-time mapping for stored/AI-returned Korean values
    trendValue: {
      "상승": "Rising",
      "하강": "Falling",
      "유지": "Steady",
    },
    intensity: {
      "높음": "High",
      "보통": "Moderate",
      "낮음": "Low",
    },
  },
};
