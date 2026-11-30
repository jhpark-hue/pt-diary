export interface BodyPartDetail {
  value: string;
  note: string;
}

export interface PostureDetail {
  score: number;
  note: string;
}

export interface GaitWearPattern {
  type: string;
  description: string;
  leftRight: string;
}

export interface GaitType {
  type: string;
  description: string;
}

export interface GaitFootAlignment {
  archType: string;
  ankleAlignment: PostureDetail;
  toeAlignment: BodyPartDetail;
}

export interface GaitBodyImpact {
  kneeImpact: PostureDetail;
  hipImpact: PostureDetail;
  spineImpact: PostureDetail;
}

export interface ShoeItem {
  brand: string;
  model: string;
  type: string;
  reason: string;
  features: string[];
  priceRange: string;
  archSupport: string;
  cushioning: string;
  stability: string;
}

export interface ShoeRecommendations {
  matchingLogic: string;
  current: {
    daily: ShoeItem[];
    workout: ShoeItem[];
  };
  afterCorrection: {
    timeline: string;
    correctedGaitType: string;
    daily: ShoeItem[];
    workout: ShoeItem[];
  };
}

export interface ShoeSizeEstimate {
  estimatedSize: number;
  sizeRange: string;
  width: string;
  widthDescription: string;
  ageGroup: string;
  gender: string;
  genderReason: string;
  footLength: string;
  footWidthCm: string;
  sizeSystem: string;
}

export interface GaitAnalysis {
  wearPattern: GaitWearPattern;
  gaitType: GaitType;
  footAlignment: GaitFootAlignment;
  bodyImpact: GaitBodyImpact;
  gaitRecommendations: string[];
  shoeSizeEstimate?: ShoeSizeEstimate;
  shoeRecommendations?: ShoeRecommendations;
}

export interface Prediction {
  photoDate: string;
  currentDate: string;
  daysSincePhoto: number;
  currentEstimate: string;
  threeMonthPrediction: string;
  sixMonthPrediction: string;
  oneYearPrediction: string;
  exerciseImpact: string | null;
  riskFactors: string[];
  milestones: string[];
}

export interface ResearchTechnique {
  title: string;
  description: string;
  applicability: string;
  source: string;
}

export interface TrendingExercise {
  name: string;
  description: string;
  benefit: string;
}

export interface LatestResearch {
  techniques: ResearchTechnique[];
  trendingExercises: TrendingExercise[];
  nutritionTips: string[];
}

export interface PostureFormCheck {
  headPosition: PostureDetail;
  spineAlignment: PostureDetail;
  shoulderPosition: PostureDetail;
  hipAlignment: PostureDetail;
  kneePosition: PostureDetail;
  footPlacement: PostureDetail;
}

export interface PostureCorrection {
  area: string;
  issue: string;
  fix: string;
  priority: string;
}

export interface PostureAnalysisResult {
  exerciseName: string;
  accuracy: { score: number; grade: string; summary: string };
  formCheck: PostureFormCheck;
  injuryRisk: { level: string; score: number; vulnerableAreas: string[]; details: string };
  corrections: PostureCorrection[];
  goodPoints: string[];
  recommendations: string[];
  summary: string;
}

export interface MedicalRiskItem {
  area: string;
  riskLevel: string;
  description: string;
  preventionTip: string;
}

export interface MedicalExerciseWarning {
  exercise: string;
  reason: string;
  alternative: string;
}

export interface MedicalRehabExercise {
  name: string;
  targetArea: string;
  frequency: string;
  description: string;
  precaution: string;
}

export interface MedicalAnalysis {
  symptomAssessment: string;
  bodyStructureImpact: string;
  musculoskeletalRisks: MedicalRiskItem[];
  exerciseWarnings: MedicalExerciseWarning[];
  rehabExercises: MedicalRehabExercise[];
  lifestyleAdvice: string[];
  referralSuggestion: string;
  disclaimer: string;
}

export interface SeverityDetail {
  detected: boolean;
  severity?: string;
  note: string;
  angle?: string;
  heightDiff?: string;
  areas?: string[];
}

export interface SpinalCurveDetail {
  type: string;
  note: string;
}

export interface MobilityDetail {
  score: number;
  note: string;
}

export interface SquatDepthDetail {
  value: string;
  note: string;
}

export interface PriorityCorrection {
  issue: string;
  priority: string;
  exercise: string;
  description: string;
}

export interface MultiViewAnalysis {
  viewsAnalyzed: string[];
  sideView: {
    forwardHeadPosture: SeverityDetail;
    roundedShoulders: SeverityDetail;
    anteriorPelvicTilt: SeverityDetail;
    spinalCurve: SpinalCurveDetail;
    kneeHyperextension: SeverityDetail;
  } | null;
  backView: {
    scoliosis: SeverityDetail;
    scapularWinging: SeverityDetail;
    shoulderAsymmetry: SeverityDetail;
    pelvicAsymmetry: SeverityDetail;
    muscleImbalance: SeverityDetail;
  } | null;
  squatView: {
    kneeValgus: SeverityDetail;
    hipMobility: MobilityDetail;
    ankleMobility: MobilityDetail;
    squatDepth: SquatDepthDetail;
    trunkLean: SeverityDetail;
    balance: MobilityDetail;
  } | null;
  compositePostureScore: number;
  compositeGrade: string;
  priorityCorrections: PriorityCorrection[];
}

export interface AnalysisResult {
  bodyType: string;
  bodyTypeDescription: string;
  ratios: { armToHeight: number; upperToLower: number };
  upperBody: {
    shoulderWidth: BodyPartDetail;
    armLength: BodyPartDetail;
    neckLength: BodyPartDetail;
    spineAlignment: BodyPartDetail;
  };
  lowerBody: {
    hipWidth: BodyPartDetail;
    legLength: BodyPartDetail;
    kneeAlignment: BodyPartDetail;
  };
  posture: {
    overallAlignment: PostureDetail;
    shoulderBalance: PostureDetail;
    hipBalance: PostureDetail;
    spinalCurvature: PostureDetail;
  };
  multiViewAnalysis: MultiViewAnalysis | null;
  gaitAnalysis: GaitAnalysis | null;
  prediction: Prediction | null;
  latestResearch: LatestResearch | null;
  medicalAnalysis: MedicalAnalysis | null;
  recommendations: string[];
  summary: string;
}

export interface AnalysisRecord {
  id: string;
  analysisType: string;
  qualitativeData: any;
  quantitativeData: any;
  rawResult: any;
  analyzedAt: string;
}

export interface ComparisonResult {
  overallChange: string;
  improvements: string[];
  declines: string[];
  bodyTypeChange: { from: string; to: string; note: string };
  postureChanges: Array<{ area: string; before: number; after: number; change: string; note: string }>;
  quantitativeChanges: Array<{ metric: string; before: string; after: string; changePercent: string }>;
  recommendations: string[];
  motivationalNote: string;
}

export interface BodyAnalysisRecord {
  id: string;
  analysisType: string;
  qualitativeData: any;
  quantitativeData: any;
  rawResult: any;
  analyzedAt: string;
}

export interface StateVectorResult {
  stateVector: {
    bodyShape: { type: string; score: number; strengths: string[]; weaknesses: string[] };
    gait: { type: string; score: number; issues: string[]; footType: string };
    posture: { overallScore: number; spineAlignment: number; shoulderBalance: number; hipBalance: number; criticalIssues: string[] };
    fitness: { trainingFrequency: string; averageVolume: string; consistency: number; strengthLevel: string; dominantBodyParts: string[]; neglectedBodyParts: string[] };
    condition: { overallScore: number; sleepQuality: number; fatigue: number; motivation: number; recovery: number; trend: string };
    injuryRisk: { overallScore: number; highRiskAreas: { area: string; risk: number; reason: string }[]; preventionPriority: string[] };
  };
  compositeScore: { total: number; grade: string; breakdown: Record<string, number> };
  integratedRecommendations: {
    immediateActions: { priority: number; category: string; action: string; reason: string; duration: string }[];
    weeklyPlan: Record<string, { focus: string; exercises: string[]; duration: string; intensity: string }>;
    postureCorrection: { issue: string; exercise: string; frequency: string; duration: string; expectedImprovement: string }[];
    gaitCorrection: { issue: string; exercise: string; shoeTip: string; expectedImprovement: string }[];
    nutritionPlan: { dailyCalories: string; macros: { protein: string; carbs: string; fat: string }; mealTiming: string[]; supplements: string[]; specialNotes: string };
  };
  prediction: {
    oneMonth: { bodyChange: string; fitnessChange: string };
    threeMonths: { bodyChange: string; fitnessChange: string };
    sixMonths: { bodyChange: string; fitnessChange: string };
    milestones: { target: string; timeline: string; confidence: number }[];
  };
  trainerNotes: { philosophyAlignment: string; suggestedFocus: string; communicationPoints: string[] };
  summary: string;
}
