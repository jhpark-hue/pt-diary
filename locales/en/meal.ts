export default {
  title: "AI Meal Analysis",

  mealType: {
    breakfast: "Breakfast",
    lunch: "Lunch",
    dinner: "Dinner",
    snack: "Snack",
  },

  duration: {
    lessThanMinute: "Under 1 min",
    hourMinute: "%{h} hr %{m} min",
    hour: "%{h} hr",
    minute: "%{m} min",
  },

  tabs: {
    analysis: "Analysis",
    guide: "Diet Guide",
  },

  permission: {
    title: "Permission Needed",
    camera: "Camera access is required.\nPlease allow camera permission in Settings.",
    photo: "Photo access is required.\nPlease allow photo access in Settings.",
  },

  alert: {
    notice: "Notice",
    error: "Error",
    cameraErrorTitle: "Camera Error",
    cameraErrorMsg: "Couldn't open the camera.\nPlease pick a photo from your gallery.",
    openGallery: "Open Gallery",
    close: "Close",
    photoProcessError: "Couldn't process the photo. Please try again.",
    photoPickError: "Something went wrong while loading the photo.",
    selectBeforePhoto: "Please select a before-meal photo.",
    analysisFailTitle: "Analysis Failed",
    analysisFailMsg: "Analysis failed. Please try again with a different photo.",
    analysisError: "An error occurred during AI meal analysis.\nPlease try again.",
    saveDoneTitle: "Saved",
    saveDoneMsg: "Your meal record has been saved.",
    saveError: "Failed to save.",
    guideFailTitle: "Failed",
    guideFailMsg: "Failed to generate the AI diet guide.",
    guideError: "An error occurred while generating the AI diet guide.",
  },

  summary: {
    title: "Today's Nutrition",
    protein: "Protein",
    carbs: "Carbs",
    fat: "Fat",
    mealCount: "%{count} meals logged",
  },

  photo: {
    before: "Before",
    after: "After",
    required: "Required",
    optional: "Optional",
    add: "Add Photo",
    help: "A before-meal photo is required. Add an after-meal photo to analyze your actual intake.",
  },

  durationCard: {
    title: "Eating Duration",
    tooFast: "⚠️ Too fast",
    aBitFast: "A bit fast",
    proper: "Good pace",
    enough: "Plenty",
  },

  analyze: {
    analyzing: "Analyzing...",
    compare: "AI Before/After Analysis",
    single: "AI Meal Analysis",
  },

  result: {
    title: "Analysis Result",
    protein: "Protein",
    carbs: "Carbs",
    fat: "Fat",
    balanceTitle: "Nutrition Balance",
    score: "%{score} pts",
    recognizedFoods: "Detected Foods",
    calorieUnit: "%{cal} kcal",
    proteinShort: "P %{value}g",
    carbsShort: "C %{value}g",
    fatShort: "F %{value}g",
    exerciseTitle: "Calorie Burn Time",
    walking: "Walking",
    running: "Running",
    cycling: "Cycling",
    minutes: "%{value} min",
    adviceTitle: "Diet Tips",
    eatingSpeedTitle: "Eating Speed Analysis",
    speedFast: "Fast",
    speedModerate: "Moderate",
    speedProper: "Good",
    eatingTime: "Eating time: %{duration}",
    saveRecord: "Save Record",
    retry: "Re-analyze",
  },

  history: {
    title: "Today's Meal Log",
    proteinShort: "P %{value}g",
    carbsShort: "C %{value}g",
    fatShort: "F %{value}g",
  },

  guide: {
    loading: "AI is analyzing today's meals...",
    ctaTitle: "AI Diet Guide",
    ctaDescWithRecords: "We'll analyze your %{count} meals today and provide a personalized guide.",
    ctaDescEmpty: "Log your meals and AI will provide a personalized diet guide.",
    ctaBtnGenerate: "Generate AI Guide",
    ctaBtnPreview: "Preview AI Guide",
    overallTitle: "Today's Diet Review",
    macroTitle: "Target Macros",
    macroCalories: "Calories (kcal)",
    macroProtein: "Protein",
    macroCarbs: "Carbs",
    macroFat: "Fat",
    mealPlanTitle: "Recommended Meals",
    tipsTitle: "Today's Diet Tips",
    regen: "Regenerate",
  },
};
