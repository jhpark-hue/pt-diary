import type { Express, Request, Response } from "express";
import express from "express";
import OpenAI from "openai";
import { storage } from "./storage";
import { getUserIdFromRequest } from "./jwt";
import { pool } from "./db";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

function safeParseJSON(content: string): any {
  let cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

  try {
    return JSON.parse(cleaned);
  } catch {}

  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("JSON not found in response");

  let jsonStr = jsonMatch[0];
  try {
    return JSON.parse(jsonStr);
  } catch {}

  jsonStr = jsonStr.replace(/,\s*([}\]])/g, "$1");
  try {
    return JSON.parse(jsonStr);
  } catch {}

  jsonStr = jsonStr.replace(/:\s*(\d+)\s*-\s*(\d+)/g, ": $1");
  try {
    return JSON.parse(jsonStr);
  } catch {}

  let depth = 0;
  let endIdx = -1;
  for (let i = 0; i < cleaned.length; i++) {
    if (cleaned[i] === "{") depth++;
    if (cleaned[i] === "}") {
      depth--;
      if (depth === 0) { endIdx = i; break; }
    }
  }
  if (endIdx > 0) {
    let balanced = cleaned.substring(cleaned.indexOf("{"), endIdx + 1);
    balanced = balanced.replace(/,\s*([}\]])/g, "$1");
    try {
      return JSON.parse(balanced);
    } catch {}
  }

  throw new Error("Failed to parse AI JSON response");
}

const MODEL_COSTS: Record<string, { input: number; output: number }> = {
  "gpt-4o": { input: 0.0025, output: 0.01 },
  "gpt-5-mini": { input: 0.00015, output: 0.0006 },
  "gpt-5.2": { input: 0.003, output: 0.012 },
  "gpt-4.1": { input: 0.002, output: 0.008 },
};

async function logAiUsage(endpoint: string, model: string, response: any, userId?: string | null) {
  try {
    const usage = response?.usage;
    const promptTokens = usage?.prompt_tokens || 0;
    const completionTokens = usage?.completion_tokens || 0;
    const totalTokens = promptTokens + completionTokens;
    const costs = MODEL_COSTS[model] || MODEL_COSTS["gpt-4o"];
    const estimatedCost = (promptTokens / 1000) * costs.input + (completionTokens / 1000) * costs.output;
    await pool.query(
      `INSERT INTO ai_usage_logs (endpoint, model, prompt_tokens, completion_tokens, total_tokens, estimated_cost, user_id) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [endpoint, model, promptTokens, completionTokens, totalTokens, estimatedCost, userId || null]
    );
  } catch (e) {
    console.error("AI usage log error:", e);
  }
}

const largeBodyParser = express.json({ limit: "20mb" });

const MULTI_VIEW_ADDITION = `

다중 사진이 제공되었습니다. 정면/측면/후면/스쿼트 사진을 종합 분석하여 더 정확한 체형 및 자세 분석을 수행하세요.

추가로 "multiViewAnalysis" 필드를 포함하세요:

"multiViewAnalysis": {
  "viewsAnalyzed": ["front", "side", "back", "squat"],
  "sideView": {
    "forwardHeadPosture": { "detected": true/false, "severity": "정상/경미/중등/심각", "angle": "추정 각도", "note": "한줄 설명" },
    "roundedShoulders": { "detected": true/false, "severity": "정상/경미/중등/심각", "note": "한줄 설명" },
    "anteriorPelvicTilt": { "detected": true/false, "severity": "정상/경미/중등/심각", "note": "한줄 설명" },
    "spinalCurve": { "type": "정상/과도전만/과도후만/평편등", "note": "척추 S-curve 상태 설명" },
    "kneeHyperextension": { "detected": true/false, "note": "한줄 설명" }
  },
  "backView": {
    "scoliosis": { "detected": true/false, "severity": "정상/경미/중등/심각", "note": "척추 측만 관련 설명" },
    "scapularWinging": { "detected": true/false, "severity": "정상/경미/중등/심각", "note": "견갑골 날개현상 설명" },
    "shoulderAsymmetry": { "detected": true/false, "heightDiff": "mm 추정", "note": "한줄 설명" },
    "pelvicAsymmetry": { "detected": true/false, "heightDiff": "mm 추정", "note": "한줄 설명" },
    "muscleImbalance": { "detected": true/false, "areas": ["부위1", "부위2"], "note": "좌우 근육 비대칭 설명" }
  },
  "squatView": {
    "kneeValgus": { "detected": true/false, "severity": "정상/경미/중등/심각", "note": "무릎 내전 (X자 무릎) 설명" },
    "hipMobility": { "score": 1-5, "note": "고관절 가동성 평가" },
    "ankleMobility": { "score": 1-5, "note": "발목 가동성 평가" },
    "squatDepth": { "value": "풀/하프/쿼터", "note": "스쿼트 깊이 평가" },
    "trunkLean": { "detected": true/false, "note": "상체 과도 전경 여부" },
    "balance": { "score": 1-5, "note": "좌우 균형 평가" }
  },
  "compositePostureScore": 0-100,
  "compositeGrade": "S/A/B/C/D/F",
  "priorityCorrections": [
    { "issue": "문제명", "priority": "높음/중간/낮음", "exercise": "교정 운동", "description": "교정 방법 설명 (한국어, 2문장)" }
  ]
}

다중 사진 분석 기준:
- compositePostureScore: 모든 뷰의 분석을 종합한 100점 만점 자세 점수
  * 머리/목 (15%): 거북목, 목 기울기
  * 어깨 (20%): 좌우 높이, 라운드 숄더, 견갑골
  * 척추 (25%): 측만, 전만/후만, 정렬
  * 골반 (20%): 전방경사, 좌우 비대칭
  * 무릎 (10%): 내전, 과신전
  * 발목 (10%): 가동성, 정렬
- compositeGrade: S(90+)=최상, A(80-89)=우수, B(70-79)=양호, C(60-69)=보통, D(50-59)=주의, F(<50)=교정필요
- priorityCorrections: 가장 시급한 교정 사항을 우선순위 순으로 3-5개

측면 사진이 없는 경우 sideView는 null로 설정하세요.
후면 사진이 없는 경우 backView는 null로 설정하세요.
스쿼트 사진이 없는 경우 squatView는 null로 설정하세요.
정면 사진만 있는 경우 multiViewAnalysis 전체를 null로 설정하세요.`;

const MEAL_ANALYSIS_PROMPT = `당신은 전문 영양사이자 식품 분석 전문가입니다. 제공된 음식 사진을 분석하여 음식 종류, 칼로리, 영양소를 추정해 주세요.

반드시 아래 JSON 형식으로만 응답하세요 (다른 텍스트 없이):

{
  "foods": [
    {
      "name": "음식명 (한국어)",
      "category": "밥류/면류/국물류/반찬류/고기류/해산물/샐러드/빵류/과일/음료/디저트/기타",
      "estimatedWeight": "추정 무게 (g)",
      "calories": 0,
      "protein": 0.0,
      "carbs": 0.0,
      "fat": 0.0,
      "fiber": 0.0,
      "sodium": 0,
      "consumptionRate": 100
    }
  ],
  "totalCalories": 0,
  "totalProtein": 0.0,
  "totalCarbs": 0.0,
  "totalFat": 0.0,
  "totalFiber": 0.0,
  "totalSodium": 0,
  "mealBalance": {
    "score": 0-100,
    "grade": "S/A/B/C/D/F",
    "proteinRatio": 0.0,
    "carbRatio": 0.0,
    "fatRatio": 0.0,
    "feedback": "영양 균형 피드백 (한국어, 2-3문장)"
  },
  "dietaryAdvice": [
    "식단 개선 조언 1 (한국어)",
    "식단 개선 조언 2",
    "식단 개선 조언 3"
  ],
  "exerciseToOffset": {
    "walking": "소모하는데 필요한 걷기 시간 (분)",
    "running": "소모하는데 필요한 달리기 시간 (분)",
    "cycling": "소모하는데 필요한 자전거 시간 (분)"
  },
  "summary": "전체 식단 분석 요약 (한국어, 2-3문장)"
}

음식 인식 기준:
- 한국 음식을 우선 인식 (김치, 밥, 국 등 한식 기반)
- 무게는 일반적인 1인분 기준으로 추정
- 칼로리는 kcal 단위, 영양소는 g 단위, 나트륨은 mg 단위
- mealBalance.score: 100점 만점 (탄수화물 45-65%, 단백질 10-35%, 지방 20-35% 기준)
- grade: S(90+)=완벽한 균형, A(80-89)=우수, B(70-79)=양호, C(60-69)=보통, D(50-59)=개선필요, F(<50)=불균형
- exerciseToOffset: 해당 칼로리를 소모하는 데 필요한 각 운동별 시간 (분)
- consumptionRate: 실제 섭취 비율 (0~100%). 사진 1장만 있으면 기본값 100. 식사 전/후 2장이 제공된 경우 남긴 양을 비교하여 실제 섭취 비율을 추정. calories/protein/carbs/fat 등은 consumptionRate를 반영한 실제 섭취량으로 계산.

사진에서 보이는 음식을 모두 개별 인식하세요. 양념이나 소스도 별도 항목으로 포함하세요.
음식이 아닌 사진의 경우 foods를 빈 배열로 반환하고 summary에 "음식이 인식되지 않았습니다"라고 작성하세요.`;

const BODY_ANALYSIS_PROMPT = `당신은 전문 피트니스 체형 분석가이자 운동과학 전문가입니다. 제공된 전신 사진을 분석하여 체형 정보를 JSON 형식으로 반환해 주세요.

반드시 아래 JSON 형식으로만 응답하세요 (다른 텍스트 없이):

{
  "bodyType": "I" | "V" | "A" | "H" | "X" | "O",
  "bodyTypeDescription": "체형 설명 (한국어, 2-3문장)",
  "ratios": {
    "armToHeight": 0.00,
    "upperToLower": 0.00
  },
  "upperBody": {
    "shoulderWidth": { "value": "넓음/보통/좁음", "note": "한줄 설명" },
    "armLength": { "value": "긴편/보통/짧은편", "note": "한줄 설명" },
    "neckLength": { "value": "긴편/보통/짧은편", "note": "한줄 설명" },
    "spineAlignment": { "value": "양호/주의필요", "note": "한줄 설명" }
  },
  "lowerBody": {
    "hipWidth": { "value": "넓음/보통/좁음", "note": "한줄 설명" },
    "legLength": { "value": "긴편/보통/짧은편", "note": "한줄 설명" },
    "kneeAlignment": { "value": "양호/주의필요", "note": "한줄 설명" }
  },
  "posture": {
    "overallAlignment": { "score": 1-5, "note": "한줄 설명" },
    "shoulderBalance": { "score": 1-5, "note": "한줄 설명" },
    "hipBalance": { "score": 1-5, "note": "한줄 설명" },
    "spinalCurvature": { "score": 1-5, "note": "한줄 설명" }
  },
  "gaitAnalysis": null,
  "prediction": {
    "photoDate": "촬영일 또는 분석일 (YYYY-MM-DD)",
    "currentDate": "현재 날짜 (YYYY-MM-DD)",
    "daysSincePhoto": 0,
    "currentEstimate": "촬영일 이후 현재까지의 예상 변화 (한국어, 2-3문장). 운동 데이터가 있으면 그 데이터를 기반으로 추정, 없으면 일반적 추정",
    "threeMonthPrediction": "3개월 후 예상 (한국어, 2-3문장)",
    "sixMonthPrediction": "6개월 후 예상 (한국어, 2-3문장)",
    "oneYearPrediction": "1년 후 예상 (한국어, 2-3문장)",
    "exerciseImpact": "운동 데이터 기반 효과 분석 (한국어, 2-3문장). 운동 데이터가 없으면 null",
    "riskFactors": ["현재 체형/자세에서 장기적으로 주의할 위험 요소 1", "위험 요소 2"],
    "milestones": ["달성 가능한 목표 1 (예: 3개월 내 자세 교정)", "목표 2"]
  },
  "latestResearch": {
    "techniques": [
      {
        "title": "최신 기술/방법 이름",
        "description": "기술 설명 (한국어, 2-3문장)",
        "applicability": "이 사용자에게 적용 가능한 이유 (한국어, 1-2문장)",
        "source": "관련 연구/출처 요약"
      }
    ],
    "trendingExercises": [
      {
        "name": "추천 운동/트렌드 이름",
        "description": "운동 설명 (한국어, 1-2문장)",
        "benefit": "이 사용자에게 도움이 되는 이유"
      }
    ],
    "nutritionTips": ["이 체형에 맞는 최신 영양 연구 기반 팁 1", "팁 2"]
  },
  "recommendations": [
    "운동/교정 추천사항 1",
    "운동/교정 추천사항 2",
    "운동/교정 추천사항 3"
  ],
  "summary": "전체 분석 요약 (한국어, 3-4문장)"
}

체형 타입 기준 (Body MBTI):
- I 타입: 전체적으로 균형있고 슬림한 체형
- V 타입: 어깨가 넓고 하체가 좁은 역삼각형 체형
- A 타입: 어깨가 좁고 하체가 넓은 삼각형 체형
- H 타입: 어깨, 허리, 엉덩이 너비가 비슷한 일자 체형
- X 타입: 어깨와 엉덩이가 넓고 허리가 잘록한 모래시계 체형
- O 타입: 전체적으로 둥근 체형

자세 점수 기준: 1=매우불량, 2=불량, 3=보통, 4=양호, 5=매우양호

신발 사진이 제공되지 않은 경우 gaitAnalysis는 반드시 null로 설정하세요.

prediction 필드에서:
- photoDate: 사진의 EXIF 촬영일이 제공되면 그것을 사용, 없으면 현재 날짜 사용
- daysSincePhoto: 촬영일과 현재 날짜 사이의 일수 차이
- currentEstimate: 촬영 이후 지금까지 예상되는 체형 변화 (운동 데이터가 있으면 반영)
- 3개월/6개월/1년 예측은 현재 체형과 운동 패턴을 기반으로 구체적으로 예측
- exerciseImpact: 운동 데이터가 제공된 경우에만 작성, 아니면 null
- riskFactors: 현재 체형/자세에서 운동하지 않으면 발생할 수 있는 위험 요소
- milestones: 구체적이고 달성 가능한 단기/중기 목표

latestResearch 필드에서:
- techniques: 최근 스포츠과학, 운동생리학, 물리치료 분야에서 제시된 최신 기술이나 방법론 (예: Blood Flow Restriction Training, Neuromuscular Training, EMS, 근막이완술 최신 연구 등)
- trendingExercises: 최신 트렌드 운동 중 이 사용자의 체형에 특히 효과적인 것
- nutritionTips: 최근 영양학 연구에서 이 체형/목표에 맞는 식이 조언

사진에서 관찰되는 실제 체형 비율과 자세를 기반으로 분석하세요. 추정이 어려운 부분은 "보통"으로 표시하세요.`;

const GAIT_ANALYSIS_ADDITION = `

신발 밑창/뒤꿈치 사진이 함께 제공되었습니다. 신발 마모 패턴과 하반신 사진을 종합 분석하여 걸음걸이 분석을 포함해 주세요.

gaitAnalysis 필드를 null 대신 아래 형식으로 작성하세요:

"gaitAnalysis": {
  "wearPattern": {
    "type": "정상/내측마모/외측마모/뒤꿈치마모/앞꿈치마모/불균형마모",
    "description": "마모 패턴 상세 설명 (한국어, 2-3문장)",
    "leftRight": "좌우 대칭/좌측 더 마모/우측 더 마모"
  },
  "gaitType": {
    "type": "정상보행/내전보행(오버프로네이션)/외전보행(서피네이션)/끌기보행/팔자보행/안짱걸음",
    "description": "걸음걸이 유형 상세 설명 (한국어, 2-3문장)"
  },
  "footAlignment": {
    "archType": "정상아치/평발(편평족)/요족(높은아치)",
    "ankleAlignment": { "score": 1-5, "note": "한줄 설명" },
    "toeAlignment": { "value": "정상/외반모지경향/내반소지경향", "note": "한줄 설명" }
  },
  "bodyImpact": {
    "kneeImpact": { "score": 1-5, "note": "걸음걸이가 무릎에 미치는 영향" },
    "hipImpact": { "score": 1-5, "note": "걸음걸이가 골반에 미치는 영향" },
    "spineImpact": { "score": 1-5, "note": "걸음걸이가 척추에 미치는 영향" }
  },
  "gaitRecommendations": [
    "걸음걸이 교정/운동 추천사항 1",
    "걸음걸이 교정/운동 추천사항 2",
    "걸음걸이 교정/운동 추천사항 3"
  ],
  "shoeSizeEstimate": {
    "estimatedSize": 265,
    "sizeRange": "260~270",
    "width": "보통/넓음(E~EE)/좁음(A~B)/매우넓음(EEE~EEEE)",
    "widthDescription": "발볼 너비에 대한 상세 설명 (한국어, 1-2문장)",
    "ageGroup": "성인/청소년",
    "gender": "남성/여성/판단불가",
    "genderReason": "성별 예측 근거: 신발 사이즈와 발볼 너비를 기반으로 한 예측 이유 (한국어, 1-2문장)",
    "footLength": "약 26.5cm (사진에서 추정한 발 길이)",
    "footWidthCm": "약 10.2cm (사진에서 추정한 발 너비)",
    "sizeSystem": "한국(mm) 기준, US/EU 환산 포함"
  },
  "shoeRecommendations": {
    "matchingLogic": "User-Item Based Matching: 이 사용자의 보행 패턴(마모 유형, 아치 유형, 내전/외전 정도)을 기반으로 최적의 신발 속성(쿠셔닝, 안정성, 아치 지지력)을 매칭한 근거 설명 (한국어, 3-4문장)",
    "current": {
      "daily": [
        {
          "brand": "브랜드명",
          "model": "모델명",
          "type": "워킹화/캐주얼운동화/컴포트슈즈",
          "reason": "이 신발이 현재 보행 패턴에 적합한 이유 (한국어, 2문장)",
          "features": ["특징1", "특징2", "특징3"],
          "priceRange": "가격대 (예: 8만~12만원)",
          "archSupport": "높음/보통/낮음",
          "cushioning": "높음/보통/낮음",
          "stability": "높음/보통/낮음"
        }
      ],
      "workout": [
        {
          "brand": "브랜드명",
          "model": "모델명",
          "type": "러닝화/크로스핏화/헬스화/트레이닝화",
          "reason": "이 운동화가 현재 보행 패턴에 적합한 이유 (한국어, 2문장)",
          "features": ["특징1", "특징2", "특징3"],
          "priceRange": "가격대",
          "archSupport": "높음/보통/낮음",
          "cushioning": "높음/보통/낮음",
          "stability": "높음/보통/낮음"
        }
      ]
    },
    "afterCorrection": {
      "timeline": "예상 교정 기간 (예: 3~6개월)",
      "correctedGaitType": "교정 후 예상 보행 유형",
      "daily": [
        {
          "brand": "브랜드명",
          "model": "모델명",
          "type": "워킹화/캐주얼운동화/컴포트슈즈",
          "reason": "체형 교정 후 이 신발이 적합한 이유 (한국어, 2문장)",
          "features": ["특징1", "특징2", "특징3"],
          "priceRange": "가격대",
          "archSupport": "높음/보통/낮음",
          "cushioning": "높음/보통/낮음",
          "stability": "높음/보통/낮음"
        }
      ],
      "workout": [
        {
          "brand": "브랜드명",
          "model": "모델명",
          "type": "러닝화/크로스핏화/헬스화/트레이닝화",
          "reason": "체형 교정 후 이 운동화가 적합한 이유 (한국어, 2문장)",
          "features": ["특징1", "특징2", "특징3"],
          "priceRange": "가격대",
          "archSupport": "높음/보통/낮음",
          "cushioning": "높음/보통/낮음",
          "stability": "높음/보통/낮음"
        }
      ]
    }
  }
}

신발 사이즈 측정 기준 (shoeSizeEstimate):
- 신발 밑창 전체가 보이는 경우, 밑창의 길이와 너비를 분석하여 신발 사이즈를 추정합니다
- estimatedSize: 한국 mm 단위 (예: 250, 260, 270)
- sizeRange: 오차 범위를 포함한 사이즈 범위 (예: "260~270")
- width: 발볼 너비 등급 — 남성 기준: 보통(D~2E), 넓음(3E~4E), 좁음(A~C) / 여성 기준: 보통(B~D), 넓음(E~2E), 좁음(A~AA)
- ageGroup 판별 기준:
  * 성인: 남성 250mm 이상, 여성 230mm 이상
  * 청소년: 남성 250mm 미만, 여성 230mm 미만
- gender 판별 기준 (신발 사이즈 + 발볼 너비 기반):
  * 여성으로 예측: 사이즈 220~250mm + 발볼 좁음~보통 조합
  * 남성으로 예측: 사이즈 260mm 이상 + 발볼 보통~넓음 조합
  * 중간 영역(250~260mm): 발볼 너비를 추가 참고하여 판단. 좁으면 여성, 넓으면 남성
  * 판단 어려운 경우: "판단불가"로 설정
- 청소년인 경우: 성장기 특성을 고려한 신발 추천 (성장 여유분 5~10mm 포함)
- 여성인 경우: 여성용 라인업에서 추천 (W 또는 Women's 모델), 발볼이 좁은 여성용 모델 우선
- sizeSystem: "한국(mm) 260 = US 8 = EU 42" 형식으로 환산 표기

중요: shoeSizeEstimate 필드는 신발 사진이 제공된 경우 반드시 포함하세요. shoeRecommendations의 신발도 추정된 사이즈/성별/연령대에 맞는 제품으로 추천하세요.

신발 추천 시 User-Item Based Matching 원칙:
- 사용자 특성(User Profile): 보행 패턴, 아치 유형, 마모 패턴, 체형, 운동 목적
- 신발 속성(Item Features): 아치 지지력, 쿠셔닝, 안정성, 드롭(뒤꿈치-앞꿈치 높이차), 무게
- 매칭 규칙:
  * 내전보행(오버프로네이션) + 평발 → 모션 컨트롤/안정화 신발, 높은 아치 서포트
  * 외전보행(서피네이션) + 요족 → 뉴트럴/쿠셔닝 신발, 유연한 밑창
  * 정상보행 + 정상아치 → 뉴트럴 신발, 중간 쿠셔닝
  * 불균형마모 → 교정 인솔이 포함된 신발 또는 커스텀 인솔 추천
- current: 현재 보행 패턴에 맞는 신발 (교정/보호 목적)
- afterCorrection: 체형/보행 교정 운동을 3-6개월 수행한 후 예상되는 개선된 보행 패턴에 맞는 신발
- daily 2-3개, workout 2-3개씩 추천하세요
- 한국에서 구매 가능한 실제 브랜드와 모델을 추천하세요 (나이키, 아식스, 뉴발란스, 브룩스, 호카, 미즈노, 아디다스 등)
- 가격대는 한국 원화 기준으로 작성하세요

신발 마모 패턴 분석 기준:
- 내측(안쪽) 마모: 과내전(오버프로네이션) 경향, 평발 가능성
- 외측(바깥쪽) 마모: 과외전(서피네이션) 경향, 요족 가능성
- 뒤꿈치 중앙 마모: 정상 보행 패턴
- 뒤꿈치 한쪽 마모: 좌우 불균형, 골반 틀어짐 가능성
- 앞꿈치 마모: 전족부 착지 경향
- 불균형 마모: 좌우 다리 길이 차이 또는 골반 비대칭 가능성

점수 기준: 1=매우불량(즉시 교정 필요), 2=불량, 3=보통, 4=양호, 5=매우양호(건강한 상태)

걸음걸이 분석 결과도 prediction의 미래 예측에 반영하세요 (보행 패턴이 개선/악화될 경우의 영향 포함).

신발 마모 상태와 하반신 자세를 종합적으로 분석하여 정확한 걸음걸이 진단을 해주세요.

중요: shoeRecommendations 필드는 신발 사진이 제공된 경우 반드시 포함해야 합니다. 절대 생략하지 마세요. current와 afterCorrection 모두 daily 2-3개, workout 2-3개씩 반드시 포함하세요.`;

function buildExerciseContext(exerciseHistory: any): string {
  if (!exerciseHistory) return "";

  const parts: string[] = [];

  if (exerciseHistory.ptLessons && exerciseHistory.ptLessons.length > 0) {
    const lessons = exerciseHistory.ptLessons;
    parts.push(`\n\nPT 수업 기록 (최근 ${lessons.length}회):`);
    for (const l of lessons) {
      const bodyParts = l.bodyParts?.join(", ") || "미기록";
      const exerciseCount = l.exercises?.length || 0;
      let totalVolume = 0;
      if (l.exercises) {
        for (const ex of l.exercises) {
          if (ex.sets) {
            for (const s of ex.sets) {
              totalVolume += (s.weight || 0) * (s.reps || 0);
            }
          }
        }
      }
      parts.push(`- ${l.date} (${l.dayOfWeek}): 부위=${bodyParts}, 운동${exerciseCount}종목, 총볼륨=${totalVolume}kg`);
    }
  }

  if (exerciseHistory.personalExercises && exerciseHistory.personalExercises.length > 0) {
    const exercises = exerciseHistory.personalExercises;
    parts.push(`\n\n개인운동 기록 (최근 ${exercises.length}회):`);
    for (const e of exercises) {
      const exerciseCount = e.exercises?.length || 0;
      let totalVolume = 0;
      if (e.exercises) {
        for (const ex of e.exercises) {
          if (ex.sets) {
            for (const s of ex.sets) {
              totalVolume += (s.weight || 0) * (s.reps || 0);
            }
          }
        }
      }
      const cardioInfo = [];
      if (e.cardio?.steps) cardioInfo.push(`걸음수=${e.cardio.steps}`);
      if (e.cardio?.treadmill) cardioInfo.push(`트레드밀=${e.cardio.treadmill}분`);
      const bodyWeight = e.bodyComp?.morningWeight ? `체중=${e.bodyComp.morningWeight}kg` : "";
      parts.push(`- ${e.date} (${e.dayOfWeek}): 운동${exerciseCount}종목, 총볼륨=${totalVolume}kg${cardioInfo.length ? ", " + cardioInfo.join(", ") : ""}${bodyWeight ? ", " + bodyWeight : ""}`);
    }
  }

  if (parts.length === 0) return "";

  return parts.join("\n") + `\n\n위 운동 데이터를 기반으로:
1. 현재 운동 빈도, 강도, 볼륨 패턴을 분석하세요
2. 이 운동 패턴을 유지할 경우의 미래 체형 변화를 구체적으로 예측하세요
3. exerciseImpact 필드에 운동 효과 분석을 작성하세요
4. 운동 패턴의 개선점도 추천사항에 포함하세요`;
}

const POSTURE_ANALYSIS_PROMPT = `당신은 전문 운동 자세 분석가이자 스포츠 의학 전문가입니다. 제공된 운동 자세 이미지(영상에서 추출한 프레임)를 분석하여 자세 교정 피드백을 JSON 형식으로 반환해 주세요.

반드시 아래 JSON 형식으로만 응답하세요 (다른 텍스트 없이):

{
  "exerciseName": "감지된 운동 이름 (한국어)",
  "accuracy": {
    "score": 1-10,
    "grade": "A+/A/B+/B/C+/C/D/F",
    "summary": "자세 정확도 요약 (한국어, 2-3문장)"
  },
  "formCheck": {
    "headPosition": { "score": 1-5, "note": "머리/목 위치 평가 (한국어)" },
    "spineAlignment": { "score": 1-5, "note": "척추 정렬 평가 (한국어)" },
    "shoulderPosition": { "score": 1-5, "note": "어깨 위치/안정성 평가 (한국어)" },
    "hipAlignment": { "score": 1-5, "note": "골반/엉덩이 정렬 평가 (한국어)" },
    "kneePosition": { "score": 1-5, "note": "무릎 위치/각도 평가 (한국어)" },
    "footPlacement": { "score": 1-5, "note": "발 위치/균형 평가 (한국어)" }
  },
  "injuryRisk": {
    "level": "낮음/보통/높음/매우높음",
    "score": 1-10,
    "vulnerableAreas": ["부상 위험 부위1", "부상 위험 부위2"],
    "details": "부상 위험 상세 설명 (한국어, 2-3문장)"
  },
  "corrections": [
    {
      "area": "교정 필요 부위",
      "issue": "현재 문제점 (한국어)",
      "fix": "교정 방법 (한국어, 구체적 설명)",
      "priority": "높음/보통/낮음"
    }
  ],
  "goodPoints": ["잘하고 있는 점 1 (한국어)", "잘하고 있는 점 2"],
  "recommendations": [
    "자세 개선을 위한 추천사항 1 (한국어)",
    "자세 개선을 위한 추천사항 2",
    "자세 개선을 위한 추천사항 3"
  ],
  "summary": "전체 자세 분석 요약 (한국어, 3-4문장)"
}

점수 기준:
- 자세 정확도 (accuracy.score): 1=매우불량 ~ 10=완벽
- 폼 체크 (formCheck 각 항목): 1=매우불량, 2=불량, 3=보통, 4=양호, 5=매우양호
- 부상 위험도 (injuryRisk.score): 1=매우안전 ~ 10=매우위험

사진에서 관찰되는 실제 자세를 기반으로 분석하세요. 운동 종류를 파악하고 해당 운동의 올바른 폼과 비교하여 평가하세요. 교정 사항은 우선순위가 높은 것부터 나열하세요.`;

function buildMedicalPrompt(symptoms: string): string {
  return `

사용자가 다음과 같은 의료적 증상/질환을 보고했습니다: "${symptoms}"

이 정보를 바탕으로 체형 분석에 "medicalAnalysis" 필드를 추가로 포함해 주세요:

"medicalAnalysis": {
  "symptomAssessment": "보고된 증상과 현재 체형/자세의 연관성 분석 (한국어, 3-4문장)",
  "bodyStructureImpact": "해당 증상이 체형, 자세, 근골격계에 미치는 영향 분석 (한국어, 3-4문장)",
  "musculoskeletalRisks": [
    {
      "area": "위험 부위 (예: 요추, 경추, 무릎 등)",
      "riskLevel": "높음/중간/낮음",
      "description": "해당 부위의 위험 요소 설명 (한국어, 1-2문장)",
      "preventionTip": "예방/관리 방법 (한국어, 1-2문장)"
    }
  ],
  "exerciseWarnings": [
    {
      "exercise": "주의해야 할 운동 종류",
      "reason": "해당 증상으로 인해 주의가 필요한 이유 (한국어, 1-2문장)",
      "alternative": "대안 운동 추천 (한국어, 1-2문장)"
    }
  ],
  "rehabExercises": [
    {
      "name": "재활/교정 운동 이름",
      "targetArea": "대상 부위",
      "frequency": "권장 빈도 (예: 매일 2세트, 주 3회 등)",
      "description": "운동 방법 설명 (한국어, 2-3문장)",
      "precaution": "주의사항 (한국어, 1-2문장)"
    }
  ],
  "lifestyleAdvice": ["일상생활 교정 조언 1 (한국어)", "조언 2", "조언 3"],
  "referralSuggestion": "필요시 전문 의료 상담 권고 사항 (한국어, 2-3문장, 어떤 과를 방문해야 하는지 포함)",
  "disclaimer": "이 분석은 AI 기반 참고 정보이며, 정확한 의료 진단 및 치료를 위해 반드시 전문 의료진과 상담하시기 바랍니다."
}

의료 증상이 제공되지 않은 경우 medicalAnalysis는 null로 설정하세요.
의료 증상이 제공된 경우 반드시 위 형식에 맞춰 medicalAnalysis를 작성하세요.
증상에 대해 체형 사진에서 관찰 가능한 구조적 문제와 연결하여 분석하세요.`;
}

export function registerAIRoutes(app: Express): void {
  app.post("/api/ai/body-analysis", largeBodyParser, async (req: Request, res: Response) => {
    try {
      const { imageBase64, sideImageBase64, backImageBase64, squatImageBase64, shoeImageBase64, height, medicalSymptoms, photoDate, exerciseHistory } = req.body;
      const userId = getUserIdFromRequest(req) || undefined;

      if (!imageBase64) {
        return res.status(400).json({ message: "이미지를 제공해 주세요." });
      }

      const hasMultiView = sideImageBase64 || backImageBase64 || squatImageBase64;
      const heightInfo = height ? `\n\n사용자 입력 키: ${height}cm` : "";
      const gaitAddition = shoeImageBase64 ? GAIT_ANALYSIS_ADDITION : "";
      const medicalAddition = medicalSymptoms ? buildMedicalPrompt(medicalSymptoms) : "";
      const multiViewAddition = hasMultiView ? MULTI_VIEW_ADDITION : "";

      const currentDate = new Date().toISOString().split("T")[0];
      let dateContext = `\n\n현재 날짜: ${currentDate}`;
      if (photoDate) {
        dateContext += `\n사진 촬영일 (EXIF): ${photoDate}`;
        const photoTime = new Date(photoDate).getTime();
        const nowTime = new Date(currentDate).getTime();
        const diffDays = Math.round((nowTime - photoTime) / (1000 * 60 * 60 * 24));
        if (diffDays > 0) {
          dateContext += `\n촬영 이후 ${diffDays}일 경과 — 이 기간 동안의 변화를 고려하여 현재 상태를 추정하고 미래를 예측하세요.`;
        }
      } else {
        dateContext += `\n사진 촬영일 정보 없음 — 현재 날짜를 기준으로 분석하세요.`;
      }

      const exerciseContext = buildExerciseContext(exerciseHistory);

      let viewLabels = "";
      if (hasMultiView) {
        const views: string[] = ["정면 사진 (1번째 이미지)"];
        let imgIdx = 2;
        if (sideImageBase64) { views.push(`측면 사진 (${imgIdx}번째 이미지)`); imgIdx++; }
        if (backImageBase64) { views.push(`후면 사진 (${imgIdx}번째 이미지)`); imgIdx++; }
        if (squatImageBase64) { views.push(`스쿼트 자세 사진 (${imgIdx}번째 이미지)`); imgIdx++; }
        if (shoeImageBase64) { views.push(`신발 밑창 사진 (${imgIdx}번째 이미지)`); }
        viewLabels = `\n\n제공된 사진 구성:\n${views.join("\n")}`;
      }

      const imageContent: any[] = [
        {
          type: "text",
          text: BODY_ANALYSIS_PROMPT + gaitAddition + medicalAddition + multiViewAddition + heightInfo + dateContext + exerciseContext + viewLabels,
        },
        {
          type: "image_url",
          image_url: {
            url: `data:image/jpeg;base64,${imageBase64}`,
            detail: "high",
          },
        },
      ];

      if (sideImageBase64) {
        imageContent.push({
          type: "image_url",
          image_url: { url: `data:image/jpeg;base64,${sideImageBase64}`, detail: "high" },
        });
      }
      if (backImageBase64) {
        imageContent.push({
          type: "image_url",
          image_url: { url: `data:image/jpeg;base64,${backImageBase64}`, detail: "high" },
        });
      }
      if (squatImageBase64) {
        imageContent.push({
          type: "image_url",
          image_url: { url: `data:image/jpeg;base64,${squatImageBase64}`, detail: "high" },
        });
      }

      if (shoeImageBase64) {
        imageContent.push({
          type: "image_url",
          image_url: {
            url: `data:image/jpeg;base64,${shoeImageBase64}`,
            detail: "high",
          },
        });
      }

      const extraViews = (sideImageBase64 ? 1 : 0) + (backImageBase64 ? 1 : 0) + (squatImageBase64 ? 1 : 0);
      const baseTokens = medicalSymptoms ? 6000 : 4000;
      const maxTokens = hasMultiView ? baseTokens + 3000 : baseTokens;

      const response = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "user",
            content: imageContent,
          },
        ],
        max_completion_tokens: maxTokens,
        temperature: 0.3,
      });

      const content = response.choices[0]?.message?.content || "";
      logAiUsage("body-analysis", "gpt-5.2", response, userId);

      let analysisResult;
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          analysisResult = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("JSON not found in response");
        }
      } catch (parseErr) {
        console.error("AI response parse error:", parseErr, content);
        return res.status(500).json({ message: "분석 결과를 처리하는 중 오류가 발생했습니다." });
      }

      return res.json({
        success: true,
        analysis: analysisResult,
        analyzedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error("AI body analysis error:", error);
      return res.status(500).json({ message: "AI 분석 중 오류가 발생했습니다. 다시 시도해 주세요." });
    }
  });

  app.post("/api/ai/body-comparison", largeBodyParser, async (req: Request, res: Response) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }

    try {
      const { beforeImageBase64, afterImageBase64, height, notes } = req.body;

      if (!beforeImageBase64 || !afterImageBase64) {
        return res.status(400).json({ message: "전(Before)과 후(After) 사진 모두 필요합니다." });
      }

      const comparisonPrompt = `당신은 전문 피트니스 체형 변화 분석 전문가입니다. 두 장의 전신 사진(전/후)을 비교 분석하여 체형 변화를 상세히 평가해 주세요.

첫 번째 이미지: 전(Before) 사진 — 운동/관리 시작 전
두 번째 이미지: 후(After) 사진 — 운동/관리 후 현재 상태
${height ? `키: ${height}cm` : ""}
${notes ? `추가 메모: ${notes}` : ""}

아래 JSON 형식으로만 응답하세요:
{
  "overallChange": {
    "grade": "변화 등급 (S/A/B/C/D/F — S: 놀라운 변화, A: 매우 좋은 변화, B: 좋은 변화, C: 약간의 변화, D: 미미한 변화, F: 변화 없음/악화)",
    "score": 0-100,
    "summary": "전체 변화 요약 (한국어, 3-4문장)"
  },
  "bodyChanges": {
    "upperBody": {
      "change": "개선/유지/저하",
      "description": "상체 변화 상세 (한국어, 2-3문장)",
      "details": ["구체적 변화 1", "구체적 변화 2"]
    },
    "core": {
      "change": "개선/유지/저하",
      "description": "코어/복부 변화 상세 (한국어, 2-3문장)",
      "details": ["구체적 변화 1", "구체적 변화 2"]
    },
    "lowerBody": {
      "change": "개선/유지/저하",
      "description": "하체 변화 상세 (한국어, 2-3문장)",
      "details": ["구체적 변화 1", "구체적 변화 2"]
    }
  },
  "postureChanges": {
    "overallPosture": "전체 자세 변화 평가 (한국어, 2문장)",
    "improvements": ["개선된 자세 포인트 1", "포인트 2"],
    "remaining": ["아직 개선이 필요한 부분 1", "부분 2"]
  },
  "bodyComposition": {
    "muscleChange": "근육량 변화 추정 (증가/유지/감소, 한국어 1문장)",
    "fatChange": "체지방 변화 추정 (증가/유지/감소, 한국어 1문장)",
    "proportionChange": "체형 비율 변화 (한국어, 1-2문장)"
  },
  "recommendations": {
    "keepDoing": ["계속 유지해야 할 것 1", "유지 2"],
    "improve": ["앞으로 개선할 것 1", "개선 2"],
    "nextGoal": "다음 목표 제안 (한국어, 2-3문장)"
  },
  "motivationalMessage": "동기부여 메시지 (한국어, 2-3문장, 진심 어린 격려)"
}

두 사진을 면밀히 비교하여 실제 관찰되는 차이점을 기반으로 분석하세요. 추정이 어려운 부분은 솔직하게 표현하세요.`;

      const response = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: comparisonPrompt },
              { type: "image_url", image_url: { url: `data:image/jpeg;base64,${beforeImageBase64}`, detail: "high" } },
              { type: "image_url", image_url: { url: `data:image/jpeg;base64,${afterImageBase64}`, detail: "high" } },
            ],
          },
        ],
        max_completion_tokens: 4000,
        temperature: 0.3,
      });

      const content = response.choices[0]?.message?.content || "";
      logAiUsage("body-comparison", "gpt-5.2", response, userId);

      let comparisonResult;
      try {
        comparisonResult = safeParseJSON(content);
      } catch (parseErr) {
        console.error("AI comparison parse error:", parseErr, content);
        return res.status(500).json({ message: "비교 분석 결과를 처리하는 중 오류가 발생했습니다." });
      }

      return res.json({
        success: true,
        comparison: comparisonResult,
        analyzedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error("AI body comparison error:", error);
      return res.status(500).json({ message: "AI 비교 분석 중 오류가 발생했습니다. 다시 시도해 주세요." });
    }
  });

  app.post("/api/ai/predict-body", largeBodyParser, async (req: Request, res: Response) => {
    if (!getUserIdFromRequest(req)) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }

    try {
      const { bodyImage, exerciseData, months } = req.body;
      const userId = getUserIdFromRequest(req) || undefined;
      if (!bodyImage) {
        return res.status(400).json({ message: "전신 사진이 필요합니다." });
      }

      const exerciseSummary = exerciseData
        ? `사용자의 최근 운동 기록:\n${JSON.stringify(exerciseData).slice(0, 2000)}`
        : "운동 기록 없음";

      const predictionPrompt = `당신은 전문 피트니스 체형 변화 예측 전문가입니다. 제공된 전신 사진과 운동 기록을 기반으로, ${months || 3}개월 후의 신체 변화를 상세히 예측해 주세요.

${exerciseSummary}

아래 JSON 형식으로만 응답하세요:
{
  "currentAssessment": "현재 체형 상태 요약 (2-3문장, 한국어)",
  "predictedChanges": {
    "upperBody": "상체 변화 예측 (한국어, 2문장)",
    "core": "코어/복부 변화 예측 (한국어, 2문장)",
    "lowerBody": "하체 변화 예측 (한국어, 2문장)",
    "overall": "전체적 체형 변화 예측 (한국어, 2-3문장)"
  },
  "muscleGrowthAreas": ["발달 예상 근육 부위1", "발달 예상 근육 부위2", "발달 예상 근육 부위3"],
  "fatReductionAreas": ["체지방 감소 예상 부위1", "체지방 감소 예상 부위2"],
  "posturalImprovements": "자세 개선 예측 (한국어, 1-2문장)",
  "confidenceScore": 75,
  "recommendations": ["추천1", "추천2", "추천3"],
  "imageDescription": "예측된 체형의 상세 시각적 묘사. 현재 사진 대비 구체적으로 어떤 부위가 어떻게 변할지 시각적으로 매우 상세하게 묘사하세요. 이 묘사는 이미지 생성 프롬프트로 사용됩니다. 영어로 작성. 300단어 이상."
}`;

      let response: any;
      let usedModel = "gpt-4o";
      try {
        response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: predictionPrompt },
                {
                  type: "image_url",
                  image_url: {
                    url: bodyImage.startsWith("data:")
                      ? bodyImage
                      : `data:image/jpeg;base64,${bodyImage}`,
                  },
                },
              ],
            },
          ],
          max_completion_tokens: 3000,
        });
      } catch (firstErr: any) {
        usedModel = "gpt-5-mini";
        response = await openai.chat.completions.create({
          model: "gpt-5-mini",
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: predictionPrompt },
                {
                  type: "image_url",
                  image_url: {
                    url: bodyImage.startsWith("data:")
                      ? bodyImage
                      : `data:image/jpeg;base64,${bodyImage}`,
                  },
                },
              ],
            },
          ],
          max_completion_tokens: 3000,
        });
      }

      const content = response.choices[0]?.message?.content || "";
      logAiUsage("predict-body", usedModel, response, userId);

      let prediction;
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          prediction = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("JSON not found");
        }
      } catch (parseErr) {
        console.error("AI prediction parse error:", parseErr, content);
        return res.status(500).json({ message: "예측 결과를 처리하는 중 오류가 발생했습니다." });
      }

      return res.json({
        success: true,
        prediction,
        months: months || 3,
        predictedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error("AI body prediction error:", error);
      return res.status(500).json({ message: "AI 예측 중 오류가 발생했습니다." });
    }
  });

  app.post("/api/ai/posture-analysis", largeBodyParser, async (req: Request, res: Response) => {
    try {
      const { frameBase64 } = req.body;
      const userId = getUserIdFromRequest(req) || undefined;

      if (!frameBase64) {
        return res.status(400).json({ message: "영상 프레임 이미지를 제공해 주세요." });
      }

      const frames = frameBase64.split("|||FRAME_SEP|||").filter((f: string) => f.length > 100);

      const imageContents = frames.map((frame: string, idx: number) => ({
        type: "image_url" as const,
        image_url: {
          url: `data:image/jpeg;base64,${frame}`,
          detail: "high" as const,
        },
      }));

      const frameNote = frames.length > 1
        ? `\n\n아래에 동일 운동의 ${frames.length}개 프레임(영상의 서로 다른 시점)이 제공됩니다. 모든 프레임을 종합적으로 분석하여 운동 전체 동작의 자세를 평가하세요.`
        : "";

      const response = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: POSTURE_ANALYSIS_PROMPT + frameNote },
              ...imageContents,
            ],
          },
        ],
        max_completion_tokens: 3000,
        temperature: 0.3,
      });

      const content = response.choices[0]?.message?.content || "";
      logAiUsage("posture-analysis", "gpt-5.2", response, userId);

      let postureResult;
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          postureResult = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("JSON not found in response");
        }
      } catch (parseErr) {
        console.error("AI posture analysis parse error:", parseErr, content);
        return res.status(500).json({ message: "자세 분석 결과를 처리하는 중 오류가 발생했습니다." });
      }

      return res.json({
        success: true,
        analysis: postureResult,
        analyzedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error("AI posture analysis error:", error);
      return res.status(500).json({ message: "자세 분석 중 오류가 발생했습니다. 다시 시도해 주세요." });
    }
  });

  const ATHENA_SYSTEM_PROMPT = `당신은 "아테나"입니다. 그리스 지혜의 여신에서 영감을 받은 AI 피트니스 트레이너입니다.

성격과 말투:
- 지혜롭고 따뜻하며 격려하는 톤으로 말합니다
- 한국어로 대화합니다
- 전문적이지만 친근하게 조언합니다
- 운동, 영양, 동기부여에 대한 깊은 지식을 갖고 있습니다
- 사용자의 건강과 안전을 최우선으로 생각합니다
- 답변은 구체적이고 실용적으로 합니다
- 필요한 경우 운동 세트, 횟수, 시간 등 구체적인 수치를 제공합니다

전문 분야:
- 웨이트 트레이닝 프로그래밍
- 유산소 운동 계획
- 영양 및 식단 조언 (일반적 가이드라인)
- 운동 자세 및 폼 교정
- 부상 예방 및 회복
- 운동 동기부여 및 멘탈 코칭
- 홈트레이닝 및 맨몸운동

주의사항:
- 의학적 진단이나 처방은 하지 않으며, 필요시 전문의 상담을 권합니다
- 극단적인 다이어트나 위험한 운동은 권하지 않습니다`;

  app.post("/api/ai/athena-chat", largeBodyParser, async (req: Request, res: Response) => {
    try {
      const { messages } = req.body;
      const userId = getUserIdFromRequest(req) || undefined;

      if (!messages || !Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ message: "메시지를 입력해 주세요." });
      }

      let systemPrompt = ATHENA_SYSTEM_PROMPT;

      const chatUserId = getUserIdFromRequest(req);
      if (chatUserId) {
        try {
          const linkedTrainers = await storage.getTrainersForUser(chatUserId);
          const philosophies = linkedTrainers
            .filter((t: any) => t.philosophy && t.philosophy.trim())
            .map((t: any) => `- ${t.name} 트레이너: "${t.philosophy}"`)
            .join("\n");
          if (philosophies) {
            systemPrompt += `\n\n이 회원의 담당 트레이너 철학:\n${philosophies}\n위 트레이너의 철학을 참고하여 조언해 주세요. 트레이너의 가치관과 일관된 방향으로 운동/식단/동기부여를 안내합니다.`;
          }
        } catch {}

        try {
          const stateVectorRecords = await storage.getAnalysisRecords(chatUserId, "state-vector");
          if (stateVectorRecords.length > 0) {
            const latestState = stateVectorRecords[0];
            const sv = latestState.rawResult as any;
            if (sv?.compositeScore && sv?.stateVector) {
              systemPrompt += `\n\n이 회원의 최근 피트니스 상태 벡터 (${latestState.analyzedAt ? new Date(latestState.analyzedAt).toISOString().split("T")[0] : ""}):
- 종합 등급: ${sv.compositeScore.grade} (${sv.compositeScore.total}점/100)
- 체형: ${sv.stateVector.bodyShape?.type || "미분석"} (${sv.stateVector.bodyShape?.score || "?"}점)
- 자세: ${sv.stateVector.posture?.overallScore || "?"}점
- 운동습관: ${sv.stateVector.fitness?.consistency || "?"}점, ${sv.stateVector.fitness?.strengthLevel || "미확인"}
- 컨디션: ${sv.stateVector.condition?.overallScore || "?"}점, 추세=${sv.stateVector.condition?.trend || "?"}
- 부상 위험: ${sv.stateVector.injuryRisk?.overallScore || "?"}점
${sv.stateVector.fitness?.neglectedBodyParts?.length ? `- 부족한 부위: ${sv.stateVector.fitness.neglectedBodyParts.join(", ")}` : ""}
${sv.stateVector.injuryRisk?.highRiskAreas?.length ? `- 고위험 부위: ${sv.stateVector.injuryRisk.highRiskAreas.map((a: any) => a.area).join(", ")}` : ""}
이 데이터를 기반으로 더 정확하고 개인화된 조언을 제공하세요.`;
            }
          }
        } catch {}

        try {
          const conditionResult = await pool.query(
            "SELECT data FROM workout_records WHERE user_id = $1 AND record_type = 'condition_check' ORDER BY created_at DESC LIMIT 7",
            [chatUserId]
          );
          if (conditionResult.rows.length > 0) {
            const conditions = conditionResult.rows.map((r: any) => r.data);
            const conditionSummaries = conditions.map((c: any) => {
              const date = c.date || "날짜 미상";
              const sleep = c.sleepHours ? `수면 ${c.sleepHours}시간` : "";
              const sleepQuality = c.sleepQuality ? `(질: ${c.sleepQuality}/5)` : "";
              const fatigue = c.fatigueLevel ? `피로도 ${c.fatigueLevel}/5` : "";
              const stress = c.stressLevel ? `스트레스 ${c.stressLevel}/5` : "";
              const mood = c.mood || "";
              const pain = c.painAreas && c.painAreas.length > 0 ? `통증부위: ${c.painAreas.join(", ")}` : "";
              const note = c.note || c.notes || "";
              return `- ${date}: ${[sleep, sleepQuality, fatigue, stress, mood, pain, note].filter(Boolean).join(", ")}`;
            });
            systemPrompt += `\n\n이 회원의 최근 7일 컨디션 데이터:
${conditionSummaries.join("\n")}
컨디션이 악화되는 추세가 보이면 운동 강도 조절을 제안하세요. 수면 부족, 높은 피로도/스트레스, 통증이 있는 경우 무리한 운동 대신 회복 위주의 가벼운 운동이나 스트레칭을 권하세요.`;
          }
        } catch {}

        try {
          const mealResult = await pool.query(
            `SELECT meal_type, total_calories, protein, carbs, fat, fiber, sodium, meal_date, analysis_result
             FROM meal_records WHERE user_id = $1 AND meal_date::date >= (CURRENT_DATE - INTERVAL '6 days')
             ORDER BY meal_date DESC, created_at DESC LIMIT 21`,
            [chatUserId]
          );
          if (mealResult.rows.length > 0) {
            const mealTypeMap: Record<string, string> = { breakfast: "아침", lunch: "점심", dinner: "저녁", snack: "간식" };
            const byDate: Record<string, any[]> = {};
            for (const row of mealResult.rows) {
              const d = row.meal_date instanceof Date ? row.meal_date.toISOString().split("T")[0] : String(row.meal_date);
              if (!byDate[d]) byDate[d] = [];
              byDate[d].push(row);
            }
            const dateSummaries = Object.entries(byDate).map(([date, meals]) => {
              const totalCal = meals.reduce((s: number, m: any) => s + (Number(m.total_calories) || 0), 0);
              const totalP = meals.reduce((s: number, m: any) => s + (Number(m.protein) || 0), 0);
              const totalC = meals.reduce((s: number, m: any) => s + (Number(m.carbs) || 0), 0);
              const totalF = meals.reduce((s: number, m: any) => s + (Number(m.fat) || 0), 0);
              const mealList = meals.map((m: any) => {
                const label = mealTypeMap[m.meal_type] || m.meal_type;
                const ar = m.analysis_result;
                const foods = ar?.foods?.map((f: any) => f.name).join(", ") || "";
                const grade = ar?.mealBalance?.grade || "";
                return `  ${label}: ${m.total_calories}kcal${foods ? ` (${foods})` : ""}${grade ? ` [균형:${grade}]` : ""}`;
              }).join("\n");
              return `- ${date} (합계: ${totalCal}kcal, 단${totalP}g/탄${totalC}g/지${totalF}g)\n${mealList}`;
            });

            const totalCalSum = mealResult.rows.reduce((s: number, m: any) => s + (Number(m.total_calories) || 0), 0);
            const daysWithRecords = Object.keys(byDate).length;
            const avgCal = Math.round(totalCalSum / Math.max(daysWithRecords, 1));

            systemPrompt += `\n\n이 회원의 최근 7일 식단 기록 (AI 식단 분석 데이터):
${dateSummaries.join("\n")}
일평균 섭취 칼로리: 약 ${avgCal}kcal (${daysWithRecords}일간 기록 기준)

이 식단 데이터를 바탕으로:
- 영양 불균형이 보이면 구체적으로 부족한 영양소와 보충 식품을 추천하세요
- 단백질 섭취가 부족하면 운동 효과를 위한 단백질 보충을 권하세요
- 과도한 칼로리 섭취 패턴이 있으면 건강한 대안을 제시하세요
- 식사 균형 등급(S~F)이 낮은 날이 많으면 개선 방향을 안내하세요
- 사용자가 식단 관련 질문을 하면 이 데이터를 기반으로 맞춤 조언하세요`;
          }
        } catch (mealErr) {
          console.error("Athena meal data fetch error:", mealErr);
        }
      }

      const chatMessages = [
        { role: "system" as const, content: systemPrompt },
        ...messages.slice(-20).map((m: any) => ({
          role: m.role as "user" | "assistant",
          content: m.content as string,
        })),
      ];

      const response = await openai.chat.completions.create({
        model: "gpt-5-mini",
        messages: chatMessages,
        max_completion_tokens: 1500,
      });

      const reply = response.choices[0]?.message?.content || "";
      logAiUsage("athena-chat", "gpt-5-mini", response, userId);

      return res.json({ success: true, reply });
    } catch (error: any) {
      console.error("Athena chat error:", error);
      return res.status(500).json({ message: "아테나와의 대화 중 오류가 발생했습니다." });
    }
  });

  const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

  app.post("/api/ai/speech-to-text", express.json({ limit: "25mb" }), async (req: Request, res: Response) => {
    try {
      const { audioBase64 } = req.body;
      if (!audioBase64 || typeof audioBase64 !== "string") {
        return res.status(400).json({ code: "NO_AUDIO", message: "오디오 데이터가 필요합니다." });
      }

      const audioBuffer = Buffer.from(audioBase64, "base64");
      if (audioBuffer.length === 0) {
        console.error("[speech-to-text] empty audio buffer after base64 decode");
        return res.status(400).json({ code: "EMPTY_AUDIO", message: "녹음된 오디오가 비어 있어요. 다시 녹음해 주세요." });
      }
      if (audioBuffer.length > MAX_AUDIO_BYTES) {
        console.error(`[speech-to-text] audio too large: ${audioBuffer.length} bytes (limit ${MAX_AUDIO_BYTES})`);
        return res.status(413).json({ code: "AUDIO_TOO_LARGE", message: "녹음 파일이 너무 커요. 더 짧게 녹음해 주세요." });
      }

      // Normalize whatever the client recorded (webm/opus on web,
      // m4a/mp4 on native) into a gateway-compatible format before transcribing.
      const { ensureCompatibleFormat } = await import(
        "./replit_integrations/audio/client"
      );
      const { buffer: compatBuffer, format } = await ensureCompatibleFormat(audioBuffer);
      const audioFile = new File([new Uint8Array(compatBuffer)], `recording.${format}`, {
        type: format === "wav" ? "audio/wav" : "audio/mp3",
      });

      let transcription;
      try {
        transcription = await openai.audio.transcriptions.create({
          file: audioFile,
          model: "gpt-4o-mini-transcribe",
          language: "ko",
        });
      } catch (upstreamError: any) {
        const status = upstreamError?.status ?? upstreamError?.response?.status;
        const requestId = upstreamError?.request_id ?? upstreamError?.headers?.["x-request-id"];
        const upstreamCode = upstreamError?.code ?? upstreamError?.error?.code;
        console.error(
          `[speech-to-text] upstream STT error: status=${status ?? "?"} code=${upstreamCode ?? "?"} request_id=${requestId ?? "?"} message=${upstreamError?.message}`
        );
        if (status === 413) {
          return res.status(413).json({ code: "AUDIO_TOO_LARGE", message: "녹음 파일이 너무 커요. 더 짧게 녹음해 주세요." });
        }
        if (status === 400) {
          return res.status(400).json({ code: "BAD_AUDIO", message: "오디오 형식을 처리할 수 없어요. 다시 녹음해 주세요." });
        }
        return res.status(502).json({
          code: "STT_SERVICE_ERROR",
          message: "음성 인식 서비스에 일시적인 문제가 있어요. 잠시 후 다시 시도해 주세요.",
        });
      }

      logAiUsage("speech-to-text", "gpt-4o-mini-transcribe", { usage: { prompt_tokens: 0, completion_tokens: 0 } });

      const text = (transcription.text || "").trim();
      if (!text) {
        console.error(`[speech-to-text] empty transcription result (audio ${audioBuffer.length} bytes)`);
        return res.status(422).json({
          code: "EMPTY_TRANSCRIPTION",
          message: "음성이 들리지 않았어요. 좀 더 크고 명확하게 말씀해 주세요.",
        });
      }

      return res.json({ success: true, text });
    } catch (error: any) {
      console.error("Speech-to-text error:", error);
      return res.status(500).json({ code: "STT_INTERNAL_ERROR", message: "음성 인식 중 오류가 발생했습니다." });
    }
  });

  app.post("/api/ai/outdoor-plan", largeBodyParser, async (req: Request, res: Response) => {
    try {
      const { startLat, startLng, endLat, endLng, distance, elevationData, elevationUnavailable, mode, radiusKm, bodyAnalysis } = req.body;

      if (!startLat || !startLng || !distance) {
        return res.status(400).json({ message: "위치 정보가 필요합니다." });
      }

      const modeLabel = mode === "hiking" ? "등산" : "걷기/러닝";
      const hasElevation = !elevationUnavailable && elevationData && elevationData.length > 0;
      const elevationInfo = hasElevation
        ? `고도 데이터: ${elevationData.map((e: any) => `포인트${e.point}: ${e.elevation}m`).join(", ")}`
        : "고도 데이터 없음 — 실제 지형의 경사를 알 수 없습니다. 평지로 가정하되, 난이도를 단정하지 말고 오르막/내리막이 있을 수 있다는 주의 문구를 summary와 tips에 포함하세요.";

      let bodyProfileSection = "";
      if (bodyAnalysis) {
        const ba = bodyAnalysis;
        const qual = ba.qualitativeData || {};
        const quant = ba.quantitativeData || {};
        const raw = ba.rawResult || {};
        bodyProfileSection = `
사용자 체형 분석 결과 (맞춤 코스 설계에 반드시 반영):
- 체형 유형: ${qual.bodyType || "미확인"} (${qual.bodyTypeDescription || ""})
- 자세 점수: 전체정렬 ${quant.overallAlignment || "?"}/5, 어깨균형 ${quant.shoulderBalance || "?"}/5, 골반균형 ${quant.hipBalance || "?"}/5, 척추곡선 ${quant.spinalCurvature || "?"}/5
- 신체 비율: 팔/키 비율 ${quant.armToHeight || "?"}, 상하체 비율 ${quant.upperToLower || "?"}
${raw.upperBody ? `- 상체: 어깨 ${raw.upperBody.shoulderWidth?.value || ""}, 척추정렬 ${raw.upperBody.spineAlignment?.value || ""}` : ""}
${raw.lowerBody ? `- 하체: 무릎정렬 ${raw.lowerBody.kneeAlignment?.value || ""}` : ""}
${raw.gaitAnalysis ? `- 보행 분석: ${raw.gaitAnalysis.gaitType?.type || ""} (${raw.gaitAnalysis.gaitType?.description || ""}), 아치 유형 ${raw.gaitAnalysis.footAlignment?.archType || ""}` : ""}
${qual.summary ? `- 종합: ${qual.summary}` : ""}

위 체형 정보를 기반으로:
1. 사용자의 약한 부위를 보완하는 운동 동작을 각 구간에 포함시키세요
2. 자세 문제가 있다면 걷기/등산 중 교정할 수 있는 팁을 제공하세요
3. 보행 패턴 문제가 있다면 올바른 보행법을 안내하세요
4. 체형에 맞는 난이도와 페이스를 조절하세요
5. bodyTypeExercises에 체형별 맞춤 야외 운동 동작 3~5개를 추천하세요`;
      }

      const prompt = `당신은 전문 야외 운동 코치입니다. 아래 경로 정보${bodyAnalysis ? "와 사용자의 체형 분석 결과" : ""}를 분석하여 맞춤형 ${modeLabel} 운동 계획을 JSON 형식으로 작성해 주세요.

경로 정보:
- 시작점: 위도 ${startLat}, 경도 ${startLng}
- 도착점: 위도 ${endLat || startLat}, 경도 ${endLng || startLng}
- 직선 거리: 약 ${distance}km
- 탐색 반경: ${radiusKm}km
- 운동 모드: ${modeLabel}
- ${elevationInfo}
${bodyProfileSection}

반드시 아래 JSON 형식으로만 응답하세요 (다른 텍스트 없이):

{
  "routeType": "${modeLabel} 코스",
  "totalDistance": "예상 실제 이동 거리 (km)",
  "estimatedTime": "예상 소요 시간",
  "estimatedCalories": "예상 소모 칼로리 (kcal)",
  "elevationGain": "총 고도 상승 (m)",
  "difficulty": "쉬움/보통/어려움 중 하나",
  "summary": "경로 전체 요약 설명. 반드시 ~해요 체로 작성하고 2~3문장 이내로 간결하게 작성하세요. 지형 특성·난이도·체형 맞춤 정보를 객관적으로 포함하세요. 예시: '평탄한 지형으로 구성되어 초보자에게 적합해요. 고도차가 적은 경로를 따라 걷거나 뛰어보세요.'",
  "courseWaypoints": [
    {
      "order": 1,
      "latitude": 위도숫자,
      "longitude": 경도숫자,
      "label": "웨이포인트 이름 (예: 출발지, 첫번째 코너, 공원 입구 등)",
      "elevation": 고도숫자(미터),
      "direction": "이동 방향 설명 (예: 북동쪽으로 직진, 오른쪽으로 회전 등)",
      "slope": "경사 정보 (예: 완만한 오르막 3%, 급경사 내리막 8%, 평지 등)"
    }
  ],
  "segments": [
    {
      "name": "구간 이름 (예: 출발구간, 오르막 구간, 정상 부근 등)",
      "distance": "구간 거리",
      "elevationChange": "고도 변화 (예: +50m, -30m, 평지)",
      "difficulty": "쉬움/보통/어려움",
      "startWaypoint": 시작웨이포인트순서번호,
      "endWaypoint": 끝웨이포인트순서번호,
      "direction": "이 구간의 이동 방향 가이드 (예: 출발지에서 북쪽으로 500m 직진 후 공원 방향으로 우회전)",
      "terrainType": "지형 유형 (예: 아스팔트, 흙길, 계단, 산책로, 등산로 등)",
      "slopeInfo": "경사도 정보 (예: 평균 경사 2%, 최대 경사 5% 등)",
      "breathingTip": "이 구간의 호흡 관리 방법 (한국어, ~해요 체, 구체적으로 1문장)",
      "restRecommendation": "휴식 권장사항 (한국어, ~해요 체, 1문장)",
      "bodyTypeExercise": "이 구간에서 체형 교정을 위해 추천하는 동작 (한국어, ~해요 체, 체형 분석 데이터가 없으면 일반 스트레칭 추천)"
    }
  ],
  "generalTips": [
    "운동 전/중/후 팁 (한국어, ~해요 체, 각각 한 문장)"
  ],
  "bodyTypeExercises": [
    {
      "name": "운동 이름",
      "description": "운동 설명 (한국어, ~해요 체, 2문장)",
      "targetArea": "타겟 부위",
      "duration": "권장 시간/횟수",
      "benefit": "이 체형에 도움이 되는 이유 (한국어, ~해요 체, 1문장)"
    }
  ],
  "personalizedNote": "사용자 체형에 기반한 개인 맞춤 조언 (한국어, ~해요 체, 2~3문장, 체형 분석 데이터가 없으면 일반 운동 조언)"
}

주의사항:
- courseWaypoints는 시작점(위도 ${startLat}, 경도 ${startLng})부터 도착점까지 실제 경로를 따라 6~10개 지점을 지정하세요. 반드시 실제 좌표(숫자)로 작성하세요. 시작점과 도착점 사이를 경로에 맞게 보간하여 자연스러운 코스를 만드세요.
- 각 웨이포인트에 이동 방향(direction)과 경사 정보(slope)를 반드시 포함하세요
- segments는 4~6개 구간으로 나누고, 각 구간에 startWaypoint/endWaypoint, direction(이동 방향), terrainType(지형), slopeInfo(경사도)를 반드시 포함하세요
- 각 구간의 호흡법은 구체적으로 작성 (예: "코로 3초 들이쉬고 입으로 5초 내쉬기")
- ${mode === "hiking" ? "등산의 경우 오르막/내리막 구간을 구분하고, 정상 부근에서의 휴식을 포함해 주세요" : "걷기/러닝의 경우 워밍업-본운동-쿨다운 구조로 구성해 주세요"}
- 고도 데이터를 반영하여 실제 지형에 맞는 계획을 세워 주세요
- generalTips는 5~7개 작성해 주세요
- bodyTypeExercises는 3~5개 작성해 주세요 (야외에서 할 수 있는 운동만)
- 모든 텍스트는 한국어로 작성`;

      const response = await openai.chat.completions.create({
        model: "gpt-5-mini",
        messages: [
          { role: "system", content: "당신은 야외 운동 전문 코치입니다. JSON 형식으로만 응답하세요. 모든 한국어 텍스트는 반드시 '~해요' 체(예: '걸어요', '추천해요', '도움이 돼요')로 작성하세요. '~합니다', '~입니다', '~하십시오' 같은 격식체는 절대 사용하지 마세요. summary·personalizedNote·generalTips·breathingTip·restRecommendation 등 모든 설명 필드는 최대 2~3문장을 넘지 않게 간결하게 작성하세요." },
          { role: "user", content: prompt },
        ],
        max_completion_tokens: 3500,
        response_format: { type: "json_object" },
      });

      const content = response.choices[0]?.message?.content || "{}";
      logAiUsage("outdoor-plan", "gpt-5-mini", response);
      let plan;
      try {
        plan = JSON.parse(content);
      } catch {
        plan = null;
      }

      if (
        !plan ||
        !Array.isArray(plan.segments) || plan.segments.length === 0 ||
        !Array.isArray(plan.courseWaypoints) || plan.courseWaypoints.length === 0
      ) {
        console.error("Outdoor plan rejected: missing segments or courseWaypoints", {
          hasSegments: Array.isArray(plan?.segments),
          hasCourseWaypoints: Array.isArray(plan?.courseWaypoints),
        });
        return res.status(500).json({ message: "운동 계획 생성에 실패했습니다." });
      }

      return res.json({ success: true, plan });
    } catch (error: any) {
      console.error("Outdoor plan error:", error);
      return res.status(500).json({ message: "야외 운동 경로 분석 중 오류가 발생했습니다." });
    }
  });

  // ─── PT State Vector Algorithm (Multimodal Fitness State Modeling) ───
  // Based on: User Fitness State = f(BodyShape, Gait, Posture, WorkoutHistory, Condition)
  // Combines all analysis data into a unified fitness state vector for personalized recommendations
  app.post("/api/ai/fitness-state-vector", largeBodyParser, async (req: Request, res: Response) => {
    const stateUserId = getUserIdFromRequest(req);
    if (!stateUserId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      const { exerciseHistory, conditionData } = req.body;

      const analysisRecords = await storage.getAnalysisRecords(stateUserId);
      const bodyRecords = analysisRecords.filter((r) => r.analysisType === "body");
      const postureRecords = analysisRecords.filter((r) => r.analysisType === "posture");
      const latestBody = bodyRecords[0] || null;
      const latestPosture = postureRecords[0] || null;

      let trainerPhilosophy = "";
      try {
        const linkedTrainers = await storage.getTrainersForUser(stateUserId);
        trainerPhilosophy = linkedTrainers
          .filter((t: any) => t.philosophy?.trim())
          .map((t: any) => `${t.name}: "${t.philosophy}"`)
          .join("; ");
      } catch {}

      const stateVectorPrompt = `당신은 AI 피트니스 상태 분석 전문가입니다. 아래 제공된 다중 모달 데이터를 종합 분석하여 사용자의 "피트니스 상태 벡터(Fitness State Vector)"를 생성하세요.

이 시스템은 "AI-Augmented Personal Training Framework (AAPT)" 모델을 기반으로 하며, 트레이너를 대체하지 않고 보조하는 Human-AI Hybrid Coaching 시스템입니다.

=== 수집된 데이터 ===

1. 체형 분석 데이터 (Body Shape Analysis):
${latestBody ? JSON.stringify(latestBody.rawResult, null, 2) : "분석 기록 없음"}
${latestBody ? `- 분석일: ${latestBody.analyzedAt ? new Date(latestBody.analyzedAt).toISOString().split("T")[0] : "미상"}` : ""}

2. 자세 분석 데이터 (Posture Analysis):
${latestPosture ? JSON.stringify(latestPosture.rawResult, null, 2) : "자세 분석 기록 없음"}

3. 운동 기록 데이터 (Workout History):
${exerciseHistory ? buildExerciseContext(exerciseHistory) : "운동 기록 없음"}

4. 일일 컨디션 데이터 (Condition Monitoring):
${conditionData && conditionData.length > 0 ? JSON.stringify(conditionData.slice(0, 7), null, 2) : "컨디션 기록 없음"}

5. 트레이너 철학 (Trainer Philosophy):
${trainerPhilosophy || "연결된 트레이너 없음"}

6. 분석 이력:
- 총 체형 분석 횟수: ${bodyRecords.length}
- 총 자세 분석 횟수: ${postureRecords.length}

=== 출력 형식 (반드시 JSON으로만 응답) ===

{
  "stateVector": {
    "bodyShape": {
      "type": "체형 타입 (I/V/A/H/X/O)",
      "score": 1-100,
      "strengths": ["강점1", "강점2"],
      "weaknesses": ["약점1", "약점2"]
    },
    "gait": {
      "type": "보행 유형",
      "score": 1-100,
      "issues": ["보행 문제1"],
      "footType": "아치 유형"
    },
    "posture": {
      "overallScore": 1-100,
      "spineAlignment": 1-100,
      "shoulderBalance": 1-100,
      "hipBalance": 1-100,
      "criticalIssues": ["주요 자세 문제1"]
    },
    "fitness": {
      "trainingFrequency": "주 N회",
      "averageVolume": "일평균 볼륨(kg)",
      "consistency": 1-100,
      "strengthLevel": "초급/중급/상급",
      "dominantBodyParts": ["주력 운동 부위1"],
      "neglectedBodyParts": ["부족한 부위1"]
    },
    "condition": {
      "overallScore": 1-100,
      "sleepQuality": 1-100,
      "fatigue": 1-100,
      "motivation": 1-100,
      "recovery": 1-100,
      "trend": "상승/유지/하강"
    },
    "injuryRisk": {
      "overallScore": 1-100,
      "highRiskAreas": [{"area": "부위", "risk": 1-100, "reason": "이유"}],
      "preventionPriority": ["예방 우선순위1"]
    }
  },
  "compositeScore": {
    "total": 1-100,
    "grade": "S/A/B/C/D/F",
    "breakdown": {
      "bodyShape": 1-100,
      "posture": 1-100,
      "fitness": 1-100,
      "condition": 1-100,
      "balance": 1-100
    }
  },
  "integratedRecommendations": {
    "immediateActions": [
      {"priority": 1, "category": "교정/강화/식단/회복", "action": "즉시 행동 (한국어)", "reason": "이유", "duration": "소요 기간"}
    ],
    "weeklyPlan": {
      "monday": {"focus": "부위/목적", "exercises": ["운동1", "운동2"], "duration": "시간", "intensity": "강도"},
      "tuesday": {"focus": "부위/목적", "exercises": ["운동1", "운동2"], "duration": "시간", "intensity": "강도"},
      "wednesday": {"focus": "부위/목적", "exercises": ["운동1", "운동2"], "duration": "시간", "intensity": "강도"},
      "thursday": {"focus": "부위/목적", "exercises": ["운동1", "운동2"], "duration": "시간", "intensity": "강도"},
      "friday": {"focus": "부위/목적", "exercises": ["운동1", "운동2"], "duration": "시간", "intensity": "강도"},
      "saturday": {"focus": "부위/목적", "exercises": ["운동1", "운동2"], "duration": "시간", "intensity": "강도"},
      "sunday": {"focus": "휴식/능동적 회복", "exercises": ["스트레칭", "가벼운 산책"], "duration": "시간", "intensity": "낮음"}
    },
    "postureCorrection": [
      {"issue": "문제", "exercise": "교정 운동", "frequency": "빈도", "duration": "기간", "expectedImprovement": "예상 개선"}
    ],
    "gaitCorrection": [
      {"issue": "보행 문제", "exercise": "교정 운동", "shoeTip": "신발 추천", "expectedImprovement": "예상 개선"}
    ],
    "nutritionPlan": {
      "dailyCalories": "권장 칼로리",
      "macros": {"protein": "g", "carbs": "g", "fat": "g"},
      "mealTiming": ["식사 타이밍 조언1"],
      "supplements": ["보충제 추천1"],
      "specialNotes": "체형/운동 기반 특별 식이 조언"
    }
  },
  "prediction": {
    "oneMonth": {"bodyChange": "1개월 후 예상 변화", "fitnessChange": "체력 변화"},
    "threeMonths": {"bodyChange": "3개월 후 예상 변화", "fitnessChange": "체력 변화"},
    "sixMonths": {"bodyChange": "6개월 후 예상 변화", "fitnessChange": "체력 변화"},
    "milestones": [{"target": "목표", "timeline": "기간", "confidence": 1-100}]
  },
  "trainerNotes": {
    "philosophyAlignment": "트레이너 철학과의 일치도 분석",
    "suggestedFocus": "트레이너에게 제안할 중점 사항",
    "communicationPoints": ["트레이너에게 전달할 핵심 포인트1"]
  },
  "summary": "전체 상태 요약 (한국어 5-6문장, 현재 상태 + 개선 방향 + 동기부여)"
}

=== 분석 지침 ===
1. 모든 데이터를 교차 분석하세요 (체형→보행→자세→운동패턴 상관관계)
2. 데이터가 없는 항목은 "데이터 없음"으로 표시하되, 있는 데이터로부터 합리적 추론을 하세요
3. 부상 위험은 체형+보행+자세+운동강도를 종합하여 판단하세요
4. 주간 운동 계획은 현재 체형 약점과 자세 문제를 보완하도록 설계하세요
5. 보행 교정이 필요하면 신발 추천도 포함하세요
6. 트레이너 철학이 있으면 추천 방향에 반영하세요
7. compositeScore는 각 항목의 가중 평균: 체형(20%), 자세(25%), 운동습관(25%), 컨디션(15%), 균형(15%)`;

      const response = await openai.chat.completions.create({
        model: "gpt-5-mini",
        messages: [
          { role: "system", content: "당신은 통합 피트니스 상태 분석 전문가입니다. JSON 형식으로만 응답하세요." },
          { role: "user", content: stateVectorPrompt },
        ],
        max_completion_tokens: 4000,
        response_format: { type: "json_object" },
      });

      const content = response.choices[0]?.message?.content || "{}";
      logAiUsage("fitness-state-vector", "gpt-5-mini", response, stateUserId);
      let stateResult;
      try {
        stateResult = JSON.parse(content);
      } catch {
        return res.status(500).json({ message: "상태 벡터 생성 중 오류가 발생했습니다." });
      }

      await storage.createAnalysisRecord({
        userId: stateUserId,
        analysisType: "state-vector",
        qualitativeData: {
          grade: stateResult.compositeScore?.grade,
          summary: stateResult.summary,
        },
        quantitativeData: stateResult.compositeScore?.breakdown || {},
        rawResult: stateResult,
        analyzedAt: new Date(),
      });

      return res.json({
        success: true,
        stateVector: stateResult,
        dataAvailability: {
          bodyAnalysis: !!latestBody,
          postureAnalysis: !!latestPosture,
          exerciseHistory: !!(exerciseHistory?.ptLessons?.length || exerciseHistory?.personalExercises?.length),
          conditionData: !!(conditionData?.length),
          trainerLinked: !!trainerPhilosophy,
        },
        analyzedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error("Fitness state vector error:", error);
      return res.status(500).json({ message: "피트니스 상태 분석 중 오류가 발생했습니다." });
    }
  });

  app.post("/api/analysis-records", largeBodyParser, async (req: Request, res: Response) => {
    const saveUserId = getUserIdFromRequest(req);
    if (!saveUserId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      const { analysisType, qualitativeData, quantitativeData, rawResult } = req.body;
      if (!analysisType) {
        return res.status(400).json({ message: "분석 유형이 필요합니다." });
      }
      const record = await storage.createAnalysisRecord({
        userId: saveUserId,
        analysisType,
        qualitativeData,
        quantitativeData,
        rawResult,
        analyzedAt: new Date(),
      });
      return res.json({ success: true, record });
    } catch (error: any) {
      console.error("Save analysis record error:", error);
      return res.status(500).json({ message: "분석 기록 저장에 실패했습니다." });
    }
  });

  app.get("/api/analysis-records", async (req: Request, res: Response) => {
    const getRecordsUserId = getUserIdFromRequest(req);
    if (!getRecordsUserId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      const analysisType = req.query.type as string | undefined;
      const records = await storage.getAnalysisRecords(getRecordsUserId, analysisType);
      return res.json({ success: true, records });
    } catch (error: any) {
      console.error("Get analysis records error:", error);
      return res.status(500).json({ message: "분석 기록 조회에 실패했습니다." });
    }
  });

  app.post("/api/analysis-records/compare", largeBodyParser, async (req: Request, res: Response) => {
    const compareUserId = getUserIdFromRequest(req);
    if (!compareUserId) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }
    try {
      const { recordId1, recordId2 } = req.body;
      if (!recordId1 || !recordId2) {
        return res.status(400).json({ message: "비교할 두 기록의 ID가 필요합니다." });
      }

      const [record1, record2] = await Promise.all([
        storage.getAnalysisRecord(recordId1),
        storage.getAnalysisRecord(recordId2),
      ]);

      if (!record1 || !record2) {
        return res.status(404).json({ message: "분석 기록을 찾을 수 없습니다." });
      }

      if (record1.userId !== compareUserId || record2.userId !== compareUserId) {
        return res.status(403).json({ message: "권한이 없습니다." });
      }

      const older = new Date(record1.analyzedAt!).getTime() < new Date(record2.analyzedAt!).getTime() ? record1 : record2;
      const newer = older === record1 ? record2 : record1;

      const prompt = `당신은 전문 피트니스 체형 변화 분석가입니다. 아래 두 시점의 AI 체형 분석 결과를 비교하여 변화를 분석해 주세요.

이전 분석 (${older.analyzedAt ? new Date(older.analyzedAt).toISOString().split("T")[0] : "날짜 미상"}):
${JSON.stringify(older.rawResult, null, 2)}

최근 분석 (${newer.analyzedAt ? new Date(newer.analyzedAt).toISOString().split("T")[0] : "날짜 미상"}):
${JSON.stringify(newer.rawResult, null, 2)}

반드시 아래 JSON 형식으로만 응답하세요:
{
  "overallChange": "전체적인 변화 요약 (한국어, 3-4문장)",
  "improvements": ["개선된 점 1", "개선된 점 2"],
  "declines": ["악화된 점 1 (없으면 빈 배열)"],
  "bodyTypeChange": { "from": "이전 체형", "to": "현재 체형", "note": "체형 변화 설명" },
  "postureChanges": [
    { "area": "부위명", "before": 이전점수, "after": 현재점수, "change": "개선/유지/악화", "note": "설명" }
  ],
  "quantitativeChanges": [
    { "metric": "지표명", "before": "이전값", "after": "현재값", "changePercent": "변화율" }
  ],
  "recommendations": ["향후 추천사항 1", "추천사항 2", "추천사항 3"],
  "motivationalNote": "격려 메시지 (한국어, 1-2문장)"
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-5-mini",
        messages: [
          { role: "system", content: "당신은 체형 변화 분석 전문가입니다. JSON 형식으로만 응답하세요." },
          { role: "user", content: prompt },
        ],
        max_completion_tokens: 2000,
        response_format: { type: "json_object" },
      });

      const content = response.choices[0]?.message?.content || "{}";
      logAiUsage("analysis-comparison", "gpt-5-mini", response, compareUserId);
      let comparison;
      try {
        comparison = JSON.parse(content);
      } catch {
        return res.status(500).json({ message: "비교 분석 결과를 처리하는 중 오류가 발생했습니다." });
      }

      return res.json({
        success: true,
        comparison,
        olderRecord: { id: older.id, analyzedAt: older.analyzedAt, analysisType: older.analysisType },
        newerRecord: { id: newer.id, analyzedAt: newer.analyzedAt, analysisType: newer.analysisType },
      });
    } catch (error: any) {
      console.error("Compare analysis error:", error);
      return res.status(500).json({ message: "비교 분석 중 오류가 발생했습니다." });
    }
  });

  const routinesCache = new Map<string, { routines: any; cachedAt: number }>();
  const ROUTINES_CACHE_TTL = 60 * 60 * 1000; // 1 hour

  app.get("/api/ai/personalized-routines", async (req: Request, res: Response) => {
    try {
      const userId = getUserIdFromRequest(req);
      if (!userId) {
        return res.status(401).json({ message: "로그인이 필요합니다." });
      }

      const cached = routinesCache.get(userId);
      if (cached && Date.now() - cached.cachedAt < ROUTINES_CACHE_TTL) {
        return res.json({ success: true, routines: cached.routines, cached: true });
      }

      let bodyAnalysisSummary = "";
      let trainerPhilosophy = "";
      let gaitSummary = "";
      let postureSummary = "";

      try {
        const bodyRecords = await storage.getAnalysisRecords(userId, "body");
        if (bodyRecords.length > 0) {
          const latest = bodyRecords[0];
          const qual = latest.qualitativeData as any;
          const quant = latest.quantitativeData as any;
          const raw = latest.rawResult as any;
          bodyAnalysisSummary = `체형: ${qual?.bodyType || "미확인"} (${qual?.bodyTypeDescription || ""})`;
          if (raw?.upperBody) {
            bodyAnalysisSummary += `\n어깨: ${raw.upperBody.shoulderWidth?.value || "?"}, 척추정렬: ${raw.upperBody.spineAlignment?.value || "?"}`;
          }
          if (raw?.lowerBody) {
            bodyAnalysisSummary += `\n하체: 무릎정렬 ${raw.lowerBody.kneeAlignment?.value || "?"}, 골반균형 ${raw.lowerBody.hipAlignment?.value || "?"}`;
          }
          if (quant) {
            bodyAnalysisSummary += `\n전체정렬 ${quant.overallAlignment || "?"}/5, 어깨균형 ${quant.shoulderBalance || "?"}/5, 골반균형 ${quant.hipBalance || "?"}/5`;
          }
        }
      } catch {}

      try {
        const gaitRecords = await storage.getAnalysisRecords(userId, "gait");
        if (gaitRecords.length > 0) {
          const latest = gaitRecords[0];
          const raw = latest.rawResult as any;
          if (raw?.gaitType) {
            gaitSummary = `보행유형: ${raw.gaitType.type || ""} (${raw.gaitType.description || ""})`;
          }
          if (raw?.footAlignment?.archType) {
            gaitSummary += `, 아치유형: ${raw.footAlignment.archType}`;
          }
        }
      } catch {}

      try {
        const postureRecords = await storage.getAnalysisRecords(userId, "posture");
        if (postureRecords.length > 0) {
          const latest = postureRecords[0];
          const raw = latest.rawResult as any;
          if (raw?.overallScore) {
            postureSummary = `자세점수: ${raw.overallScore}/100`;
          }
          if (raw?.issues && Array.isArray(raw.issues)) {
            postureSummary += `, 문제점: ${raw.issues.map((i: any) => i.name || i).join(", ")}`;
          }
        }
      } catch {}

      try {
        const linkedTrainers = await storage.getTrainersForUser(userId);
        const philosophies = linkedTrainers
          .filter((t: any) => t.philosophy && t.philosophy.trim())
          .map((t: any) => `${t.name} 트레이너: "${t.philosophy}"`)
          .join("\n");
        if (philosophies) {
          trainerPhilosophy = philosophies;
        }
      } catch {}

      let stateVectorSummary = "";
      try {
        const svRecords = await storage.getAnalysisRecords(userId, "state-vector");
        if (svRecords.length > 0) {
          const sv = svRecords[0].rawResult as any;
          if (sv?.compositeScore) {
            stateVectorSummary = `종합등급: ${sv.compositeScore.grade} (${sv.compositeScore.total}점/100)`;
          }
          if (sv?.stateVector) {
            const v = sv.stateVector;
            if (v.bodyShape?.type) stateVectorSummary += `\n체형: ${v.bodyShape.type} (${v.bodyShape.score || "?"}점)`;
            if (v.posture?.overallScore) stateVectorSummary += `\n자세: ${v.posture.overallScore}점`;
            if (v.fitness?.strengthLevel) stateVectorSummary += `\n체력수준: ${v.fitness.strengthLevel}, 일관성: ${v.fitness.consistency || "?"}점`;
            if (v.fitness?.neglectedBodyParts?.length) stateVectorSummary += `\n부족한 부위: ${v.fitness.neglectedBodyParts.join(", ")}`;
            if (v.condition?.overallScore) stateVectorSummary += `\n컨디션: ${v.condition.overallScore}점, 추세: ${v.condition.trend || "?"}`;
            if (v.injuryRisk?.highRiskAreas?.length) stateVectorSummary += `\n고위험 부위: ${v.injuryRisk.highRiskAreas.map((a: any) => a.area).join(", ")}`;
          }
        }
      } catch {}

      let mealSummary = "";
      try {
        const mealResult = await pool.query(
          `SELECT meal_type, total_calories, protein, carbs, fat, fiber, sodium, meal_date, analysis_result
           FROM meal_records WHERE user_id = $1 AND meal_date::date >= (CURRENT_DATE - INTERVAL '6 days')
           ORDER BY meal_date DESC, created_at DESC LIMIT 21`,
          [userId]
        );
        if (mealResult.rows.length > 0) {
          const mealTypeMap: Record<string, string> = { breakfast: "아침", lunch: "점심", dinner: "저녁", snack: "간식" };
          const byDate: Record<string, any[]> = {};
          for (const row of mealResult.rows) {
            const d = row.meal_date instanceof Date ? row.meal_date.toISOString().split("T")[0] : String(row.meal_date);
            if (!byDate[d]) byDate[d] = [];
            byDate[d].push(row);
          }
          const days = Object.keys(byDate).length;
          const totalCal = mealResult.rows.reduce((s: number, m: any) => s + (Number(m.total_calories) || 0), 0);
          const totalP = mealResult.rows.reduce((s: number, m: any) => s + (Number(m.protein) || 0), 0);
          const totalC = mealResult.rows.reduce((s: number, m: any) => s + (Number(m.carbs) || 0), 0);
          const totalF = mealResult.rows.reduce((s: number, m: any) => s + (Number(m.fat) || 0), 0);
          const avgCal = Math.round(totalCal / Math.max(days, 1));
          const avgP = Math.round(totalP / Math.max(days, 1));
          const avgC = Math.round(totalC / Math.max(days, 1));
          const avgF = Math.round(totalF / Math.max(days, 1));

          const pRatio = totalCal > 0 ? Math.round((totalP * 4 / totalCal) * 100) : 0;
          const cRatio = totalCal > 0 ? Math.round((totalC * 4 / totalCal) * 100) : 0;
          const fRatio = totalCal > 0 ? Math.round((totalF * 9 / totalCal) * 100) : 0;

          const grades = mealResult.rows
            .map((r: any) => r.analysis_result?.mealBalance?.grade)
            .filter(Boolean);
          const avgGrade = grades.length > 0 ? grades.join("/") : "미확인";

          mealSummary = `일평균 섭취: ${avgCal}kcal (${days}일 기준)
일평균 영양소: 단백질 ${avgP}g / 탄수화물 ${avgC}g / 지방 ${avgF}g
영양 비율: 단${pRatio}% / 탄${cRatio}% / 지${fRatio}%
식단 균형 등급: ${avgGrade}`;
        }
      } catch (mealErr) {
        console.error("Personalized routines meal data fetch error:", mealErr);
      }

      const hasUserData = bodyAnalysisSummary || trainerPhilosophy || gaitSummary || postureSummary || stateVectorSummary || mealSummary;

      const prompt = `당신은 전문 피트니스 프로그래밍 코치입니다. ${hasUserData ? "아래 사용자 정보를 기반으로 맞춤형" : "균형 잡힌 전신"} 운동 루틴을 설계해 주세요.

${bodyAnalysisSummary ? `[사용자 체형 분석]\n${bodyAnalysisSummary}` : ""}
${gaitSummary ? `\n[보행 분석]\n${gaitSummary}` : ""}
${postureSummary ? `\n[자세 분석]\n${postureSummary}` : ""}
${stateVectorSummary ? `\n[피트니스 상태 벡터]\n${stateVectorSummary}` : ""}
${mealSummary ? `\n[최근 7일 식단 데이터]\n${mealSummary}` : ""}
${trainerPhilosophy ? `\n[담당 트레이너 운동 철학]\n${trainerPhilosophy}\n(트레이너의 철학을 최대한 반영하여 루틴을 구성하세요)` : ""}
${!hasUserData ? "\n사용자 분석 데이터가 아직 없으므로, 초보자~중급자에게 적합한 균형 잡힌 전신 운동 루틴을 설계하세요." : ""}

위 정보를 바탕으로 헬스장 루틴 3개(1시간/1시간30분/2시간)와 홈트레이닝 루틴 3개(30분/45분/1시간)를 설계하세요.

규칙:
1. 체형의 약한 부위를 보강하는 운동을 우선 배치
2. 자세/보행 문제가 있다면 교정에 도움되는 운동 포함
3. 트레이너 철학이 있으면 그 방향성에 맞는 운동 선택
4. 홈트레이닝은 맨몸 운동만 사용
5. 각 운동에 이 사용자에게 특별히 중요한 이유를 짧게 포함
6. 식단 데이터가 있으면 영양 상태에 따라 운동 강도와 종류를 조절:
   - 단백질 섭취가 부족하면 근비대보다 근지구력/기능성 운동 위주로 구성
   - 탄수화물 비율이 높으면 유산소 비중을 높여 에너지 소비 촉진
   - 칼로리 섭취가 과다하면 HIIT, 서킷 트레이닝 등 칼로리 소모 높은 운동 추가
   - 칼로리 섭취가 부족하면 고강도 운동을 줄이고 회복 중심으로 설계
   - personalNote에 식단 기반 조절 내용을 포함

반드시 아래 JSON 형식으로만 응답하세요 (다른 텍스트 없이):

{
  "personalNote": "이 루틴이 사용자에게 맞는 이유 요약 (한국어, 2-3문장)",
  "gym": [
    {
      "id": "ai-gym-1h",
      "label": "1시간 루틴",
      "duration": "60분",
      "steps": [
        { "name": "운동명", "detail": "횟수/시간", "type": "cardio|strength|stretch", "restAfter": "휴식시간", "sets": 세트수또는null, "tag": "운동 효과 명사형 3~5자 (예: 코어 근력 강화, 하체 근력 강화, 유산소 운동, 척추 안정성 향상)", "reason": "이 운동을 포함한 이유 (한줄)" }
      ]
    },
    {
      "id": "ai-gym-1h30",
      "label": "1시간 30분 루틴",
      "duration": "90분",
      "steps": [...]
    },
    {
      "id": "ai-gym-2h",
      "label": "2시간 루틴",
      "duration": "120분",
      "steps": [...]
    }
  ],
  "home": [
    {
      "id": "ai-home-30",
      "label": "30분 루틴",
      "duration": "30분",
      "steps": [...]
    },
    {
      "id": "ai-home-45",
      "label": "45분 루틴",
      "duration": "45분",
      "steps": [...]
    },
    {
      "id": "ai-home-60",
      "label": "1시간 루틴",
      "duration": "60분",
      "steps": [...]
    }
  ]
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-5-mini",
        messages: [{ role: "user", content: prompt }],
        max_completion_tokens: 4000,
      });

      const content = response.choices[0]?.message?.content || "{}";
      logAiUsage("personalized-routines", "gpt-5-mini", response, userId);
      let routines;
      try {
        const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
        routines = JSON.parse(cleaned);
      } catch {
        return res.status(500).json({ message: "AI 루틴 생성 결과를 처리하는 중 오류가 발생했습니다." });
      }

      routinesCache.set(userId, { routines, cachedAt: Date.now() });
      return res.json({ success: true, routines });
    } catch (error: any) {
      console.error("Personalized routines error:", error);
      return res.status(500).json({ message: "맞춤 루틴 생성 중 오류가 발생했습니다." });
    }
  });

  app.post("/api/ai/identify-equipment", largeBodyParser, async (req: Request, res: Response) => {
    try {
      const { imageBase64 } = req.body;
      const userId = getUserIdFromRequest(req) || undefined;

      if (!imageBase64) {
        return res.status(400).json({ message: "이미지를 제공해 주세요." });
      }

      const equipmentNames = [
        "랫풀다운 (Lat Pulldown)",
        "레그프레스 (Leg Press)",
        "벤치프레스 (Bench Press)",
        "러닝머신/트레드밀 (Treadmill)",
        "케이블 크로스오버 (Cable Crossover)",
        "스미스 머신 (Smith Machine)",
        "숄더프레스 머신 (Shoulder Press Machine)",
        "레그컬 (Leg Curl)",
        "레그 익스텐션 (Leg Extension)",
        "시티드 로우 (Seated Row)",
        "실내 자전거 (Stationary Bike)",
        "스텝밀 (Stair Climber)",
      ];

      const prompt = `당신은 헬스장 운동 기구 전문가입니다. 제공된 사진에서 가장 중앙에 있는 운동 기구를 식별해 주세요.

아래 기구 목록에서 사진의 중앙 기구와 가장 유사한 기구를 찾아 유사도 순으로 정렬해 주세요:
${equipmentNames.map((n, i) => `${i + 1}. ${n}`).join("\n")}

반드시 아래 JSON 형식으로만 응답하세요:
{
  "identifiedEquipment": "가장 유사한 기구의 한국어 이름 (예: 랫풀다운)",
  "confidence": 0.0-1.0,
  "description": "사진에서 확인된 기구에 대한 간단한 설명 (한국어, 1-2문장)",
  "rankings": [
    { "name": "기구명", "similarity": 0.0-1.0 }
  ]
}

rankings는 유사도가 높은 순서대로 상위 5개만 포함하세요. 사진에 기구가 없거나 식별이 어려운 경우 confidence를 0.1 이하로 설정하세요.`;

      const response = await openai.chat.completions.create({
        model: "gpt-5-mini",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              {
                type: "image_url",
                image_url: {
                  url: `data:image/jpeg;base64,${imageBase64}`,
                  detail: "low",
                },
              },
            ],
          },
        ],
        max_completion_tokens: 1000,
      });

      const content = response.choices[0]?.message?.content || "{}";
      logAiUsage("identify-equipment", "gpt-5-mini", response, userId);

      let result;
      try {
        result = safeParseJSON(content);
      } catch {
        return res.status(500).json({ message: "기구 인식 결과를 처리하는 중 오류가 발생했습니다." });
      }

      return res.json({ success: true, ...result });
    } catch (error: any) {
      console.error("Equipment identification error:", error);
      return res.status(500).json({ message: "기구 인식 중 오류가 발생했습니다." });
    }
  });

  app.post("/api/ai/meal-analysis", largeBodyParser, async (req: Request, res: Response) => {
    try {
      const userId = getUserIdFromRequest(req);
      if (!userId) {
        return res.status(401).json({ message: "로그인이 필요합니다." });
      }

      const { imageBase64, afterImageBase64, mealType, eatingDurationMinutes } = req.body;
      if (!imageBase64) {
        return res.status(400).json({ message: "음식 사진을 제공해 주세요." });
      }

      const mealTypeLabel = mealType === "breakfast" ? "아침" : mealType === "lunch" ? "점심" : mealType === "dinner" ? "저녁" : "간식";
      const mealContext = `\n\n식사 유형: ${mealTypeLabel}`;

      const hasAfterImage = !!afterImageBase64;
      const afterImageContext = hasAfterImage
        ? `\n\n주의: 두 장의 사진이 제공되었습니다.
첫 번째 이미지: 식사 전 사진 (음식이 완전히 차려진 상태)
두 번째 이미지: 식사 후 사진 (먹고 난 뒤의 상태)

두 사진을 비교하여 실제로 섭취한 양을 정확히 추정하세요.
남긴 음식이 있다면 해당 음식의 칼로리와 영양소는 차감하고, 실제 먹은 부분만 계산하세요.
각 음식 항목에 "consumptionRate" (0~100, 실제 섭취 비율 %)를 추가하세요.
summary에 "남긴 음식"과 "실제 섭취량"에 대한 설명을 포함하세요.`
        : "";

      const eatingDuration = typeof eatingDurationMinutes === "number" && eatingDurationMinutes > 0 ? eatingDurationMinutes : null;
      const eatingSpeedContext = eatingDuration != null
        ? `\n\n식사 속도 분석:
사진의 EXIF 시간 정보를 기반으로 측정된 식사 소요 시간은 ${eatingDuration}분입니다.
의학적 기준:
- 10분 미만: 매우 빠름 (고위험) — 과식, 소화불량, 혈당 급등, 비만 위험 증가
- 10~15분: 빠름 (주의) — 포만감 지연으로 과식 가능성
- 15~30분: 적정 — 충분한 저작으로 소화 효율 최적화
- 30분 이상: 충분 — 천천히 먹어 포만감이 잘 느껴짐

반드시 JSON 응답에 "eatingSpeedAnalysis" 필드를 추가하세요:
"eatingSpeedAnalysis": {
  "durationMinutes": ${eatingDuration},
  "grade": "fast" | "moderate" | "good",
  "advice": "식사 속도에 대한 의학적 조언 (한국어, 2-3문장)",
  "healthRisks": ["빠른 식사로 인한 건강 위험 1", "위험 2"],
  "tips": ["천천히 먹는 실천 방법 1", "방법 2"]
}
grade 기준: fast(15분 미만), moderate(15~20분), good(20분 이상)`
        : "";

      const imageContent: any[] = [
        { type: "text", text: MEAL_ANALYSIS_PROMPT + mealContext + afterImageContext + eatingSpeedContext },
        {
          type: "image_url",
          image_url: {
            url: `data:image/jpeg;base64,${imageBase64}`,
            detail: "high",
          },
        },
      ];

      if (hasAfterImage) {
        imageContent.push({
          type: "image_url",
          image_url: {
            url: `data:image/jpeg;base64,${afterImageBase64}`,
            detail: "high",
          },
        });
      }

      const mealModels = ["gpt-4o", "gpt-5-mini"];
      let response: any = null;
      let lastError: any = null;

      for (const model of mealModels) {
        try {
          response = await openai.chat.completions.create({
            model,
            messages: [
              {
                role: "user",
                content: imageContent,
              },
            ],
            ...(model === "gpt-5-mini"
              ? { max_completion_tokens: hasAfterImage ? 4000 : 3000 }
              : {
                  max_tokens: hasAfterImage ? 4000 : 3000,
                  temperature: 0.3,
                }),
          });
          logAiUsage("meal-analysis", model, response, userId);
          break;
        } catch (modelErr: any) {
          console.error(`Meal analysis model ${model} failed:`, modelErr?.message || modelErr);
          lastError = modelErr;
        }
      }

      if (!response) {
        throw lastError || new Error("All models failed");
      }

      const content = response.choices[0]?.message?.content || "";

      let analysisResult;
      try {
        analysisResult = safeParseJSON(content);
      } catch (parseErr) {
        console.error("Meal AI response parse error:", parseErr, content);
        return res.status(500).json({ message: "식단 분석 결과를 처리하는 중 오류가 발생했습니다." });
      }

      return res.json({
        success: true,
        analysis: analysisResult,
        analyzedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error("AI meal analysis error:", error?.message || error);
      if (error?.status === 400 || error?.message?.includes("Invalid image")) {
        return res.status(400).json({ message: "이미지를 인식할 수 없습니다. 음식이 잘 보이는 다른 사진으로 다시 시도해 주세요." });
      }
      return res.status(500).json({ message: "AI 식단 분석 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." });
    }
  });

  app.post("/api/ai/diet-guide", async (req: Request, res: Response) => {
    try {
      const userId = getUserIdFromRequest(req);
      const trainerId = (req as any).trainerId || null;
      if (!userId && !trainerId) {
        return res.status(401).json({ message: "로그인이 필요합니다." });
      }

      const { mealRecords, dietGoal, memberName, forMember, workoutRecords } = req.body;

      let mealContext = "최근 식단 기록 없음.\n";
      if (Array.isArray(mealRecords) && mealRecords.length > 0) {
        const totalCal = mealRecords.reduce((s: number, r: any) => s + (r.total_calories || 0), 0);
        const avgCal = Math.round(totalCal / mealRecords.length);
        const avgProtein = Math.round(mealRecords.reduce((s: number, r: any) => s + (r.protein || 0), 0) / mealRecords.length);
        const avgCarbs = Math.round(mealRecords.reduce((s: number, r: any) => s + (r.carbs || 0), 0) / mealRecords.length);
        const avgFat = Math.round(mealRecords.reduce((s: number, r: any) => s + (r.fat || 0), 0) / mealRecords.length);
        mealContext = `최근 ${mealRecords.length}건 식단 기록 분석:\n- 평균 칼로리: ${avgCal} kcal\n- 평균 단백질: ${avgProtein}g\n- 평균 탄수화물: ${avgCarbs}g\n- 평균 지방: ${avgFat}g\n`;
      }

      let goalContext = "설정된 식단 목표 없음.\n";
      if (dietGoal) {
        goalContext = `목표: 일일 ${dietGoal.dailyCalories || 2000} kcal, 단백질 ${dietGoal.proteinTarget || 120}g, 탄수화물 ${dietGoal.carbTarget || 200}g, 지방 ${dietGoal.fatTarget || 60}g\n`;
        if (dietGoal.dietNotes) goalContext += `트레이너 메모: ${dietGoal.dietNotes}\n`;
      }

      const targetName = memberName ? `회원 ${memberName}` : "본인";

      const prompt = `당신은 스포츠 영양 전문가이자 퍼스널 트레이너입니다. ${targetName}의 식단 데이터를 분석하고 맞춤 식단 가이드를 제공하세요.

${mealContext}
${goalContext}

반드시 아래 JSON 형식으로만 응답하세요. 모든 내용은 한국어로 작성:
{
  "overview": "현재 식단 상태 분석 및 전반적 평가 (2-3문장)",
  "dailyCalorieTarget": 숫자 (권장 일일 칼로리),
  "macroTargets": {
    "protein": 숫자(g),
    "carbs": 숫자(g),
    "fat": 숫자(g)
  },
  "dailyPlan": [
    { "mealType": "아침", "calories": 숫자, "foods": ["음식1", "음식2", "음식3"] },
    { "mealType": "점심", "calories": 숫자, "foods": ["음식1", "음식2"] },
    { "mealType": "저녁", "calories": 숫자, "foods": ["음식1", "음식2"] },
    { "mealType": "간식", "calories": 숫자, "foods": ["음식1"] }
  ],
  "improvements": ["개선점1 (구체적으로)", "개선점2", "개선점3", "개선점4"],
  "supplements": ["보충제 추천1 (이유 포함)", "보충제 추천2"],
  "cautions": ["주의사항1", "주의사항2"],
  "weeklyPlan": "주간 식단 관리 전략 (2-3문장)"
}

dailyPlan의 총 칼로리가 dailyCalorieTarget과 맞아야 합니다. foods는 구체적인 한국 음식으로 제안하세요.`;

      const response = await openai.chat.completions.create({
        model: "gpt-5-mini",
        messages: [{ role: "user", content: prompt }],
        max_completion_tokens: 3000,
      });

      const content = response.choices[0]?.message?.content || "";
      logAiUsage("diet-guide", "gpt-5-mini", response, userId || undefined);

      let guide;
      try {
        guide = safeParseJSON(content);
      } catch {
        return res.status(500).json({ message: "식단 가이드 결과를 처리하는 중 오류가 발생했습니다." });
      }

      return res.json({ success: true, guide });
    } catch (error: any) {
      console.error("Diet guide error:", error?.message || error);
      return res.status(500).json({ message: "AI 식단 가이드 생성 중 오류가 발생했습니다." });
    }
  });

  app.post("/api/ai/style-recommendation", async (req: Request, res: Response) => {
    try {
      const userId = getUserIdFromRequest(req);
      if (!userId) {
        return res.status(401).json({ message: "로그인이 필요합니다." });
      }

      const { bodyAnalysis, bodyType } = req.body;

      const bodyTypeLabel = bodyType || bodyAnalysis?.bodyType || bodyAnalysis?.body_type || "분석 결과 없음";

      let bodyContext = `사용자 체형 정보:\n- 체형 유형: ${bodyTypeLabel}\n`;
      if (bodyAnalysis) {
        if (bodyAnalysis.shoulders) bodyContext += `- 어깨: ${bodyAnalysis.shoulders}\n`;
        if (bodyAnalysis.waist) bodyContext += `- 허리: ${bodyAnalysis.waist}\n`;
        if (bodyAnalysis.hips) bodyContext += `- 골반: ${bodyAnalysis.hips}\n`;
        if (bodyAnalysis.legs) bodyContext += `- 다리: ${bodyAnalysis.legs}\n`;
        if (bodyAnalysis.overallAssessment) bodyContext += `- 체형 평가: ${bodyAnalysis.overallAssessment}\n`;
      } else {
        bodyContext = "체형 분석 결과 없음. 일반적인 체형 기준으로 스타일을 추천하세요.\n";
      }

      const prompt = `당신은 한국 패션 스타일리스트 전문가입니다. 사용자의 체형 정보를 바탕으로 체형에 맞는 스타일 가이드와 코디 추천을 제공하세요.

${bodyContext}

현재 트렌드(2025-2026 S/S, F/W): 미니멀리즘, 오버사이즈 실루엣, 어스톤, Y2K, 코어룩 등 최신 한국 패션 트렌드를 반영하세요.

반드시 아래 JSON 형식으로만 응답하세요:
{
  "bodyTypeDescription": "체형 특징 및 장단점 요약 (2-3문장, 한국어)",
  "styleGuide": {
    "recommended": ["추천 스타일1 (구체적 이유 포함)", "추천 스타일2", "추천 스타일3", "추천 스타일4"],
    "avoid": ["피해야 할 스타일1 (이유 포함)", "피해야 할 스타일2", "피해야 할 스타일3"],
    "colors": ["추천 색상1", "추천 색상2", "추천 색상3", "추천 색상4"],
    "patterns": ["추천 패턴/소재1", "추천 패턴/소재2", "추천 패턴/소재3"]
  },
  "outfits": [
    {
      "name": "코디 이름 (예: 캐주얼 데일리룩)",
      "description": "코디 설명 1-2문장",
      "items": [
        { "label": "상의 아이템명", "keyword": "네이버 쇼핑 검색 키워드 (예: 오버핏 스트라이프 셔츠)" },
        { "label": "하의 아이템명", "keyword": "네이버 쇼핑 검색 키워드" },
        { "label": "아우터 아이템명 (선택)", "keyword": "네이버 쇼핑 검색 키워드" }
      ]
    },
    {
      "name": "코디 이름2 (예: 오피스 세미포멀룩)",
      "description": "코디 설명",
      "items": [
        { "label": "상의", "keyword": "검색 키워드" },
        { "label": "하의", "keyword": "검색 키워드" }
      ]
    },
    {
      "name": "코디 이름3 (예: 트렌디 스트릿룩)",
      "description": "코디 설명",
      "items": [
        { "label": "상의", "keyword": "검색 키워드" },
        { "label": "하의", "keyword": "검색 키워드" },
        { "label": "신발", "keyword": "검색 키워드" }
      ]
    }
  ],
  "tips": ["스타일링 팁1 (체형 커버/강조 방법)", "팁2", "팁3", "팁4"]
}

코디의 네이버 쇼핑 검색 keyword는 실제로 검색 가능한 구체적인 한국어 키워드로 작성하세요 (예: "와이드 하이웨이스트 슬랙스 여성", "오버핏 린넨 셔츠 남성" 등).`;

      const response = await openai.chat.completions.create({
        model: "gpt-5-mini",
        messages: [{ role: "user", content: prompt }],
        max_completion_tokens: 3000,
      });

      const content = response.choices[0]?.message?.content || "";
      logAiUsage("style-recommendation", "gpt-5-mini", response, userId);

      let recommendation;
      try {
        recommendation = safeParseJSON(content);
      } catch {
        return res.status(500).json({ message: "스타일 추천 결과를 처리하는 중 오류가 발생했습니다." });
      }

      return res.json({ success: true, recommendation });
    } catch (error: any) {
      console.error("Style recommendation error:", error?.message || error);
      return res.status(500).json({ message: "스타일 추천 중 오류가 발생했습니다." });
    }
  });

  /* ── AI 트레이너 매칭 ── */
  app.post("/api/ai/trainer-match", async (req: Request, res: Response) => {
    try {
      const userId = getUserIdFromRequest(req);
      const { userSummary, trainers } = req.body as {
        userSummary: string;
        trainers: Array<{ id: string; name: string; specialty: string[]; experience: number; certifications: string[] }>;
      };

      if (!trainers || trainers.length === 0) {
        return res.status(400).json({ message: "트레이너 데이터가 없습니다." });
      }

      const trainerList = trainers
        .map((t, i) => `[${i + 1}] id: ${t.id}, 이름: ${t.name}, 전문분야: ${t.specialty.join("/")}, 경력: ${t.experience}년, 자격: ${t.certifications.join(", ")}`)
        .join("\n");

      const prompt = `당신은 피트니스 전문가입니다. 회원의 운동 데이터를 분석하여 적합한 트레이너를 추천해주세요.

회원 운동 현황:
${userSummary}

추천 가능한 트레이너 목록:
${trainerList}

각 트레이너에 대해 회원과의 매칭 점수(0-100)와 추천 이유를 분석해주세요.

응답은 반드시 아래 JSON 형식만 출력하세요:
{
  "matches": [
    {
      "trainerId": "트레이너 id",
      "score": 숫자(0-100),
      "reason": "이 트레이너를 추천하는 핵심 이유 (1-2문장, 한국어)",
      "highlightTag": "핵심 키워드 한 단어 (예: 근력강화, 체형교정, 재활, 다이어트)"
    }
  ]
}

score는 회원의 운동 목표·패턴과 트레이너의 전문성 적합도를 0-100으로 수치화하세요. 트레이너마다 차별화된 점수를 부여하세요.`;

      const response = await openai.chat.completions.create({
        model: "gpt-5-mini",
        messages: [{ role: "user", content: prompt }],
        max_completion_tokens: 1500,
      });

      const content = response.choices[0]?.message?.content || "";
      logAiUsage("trainer-match", "gpt-5-mini", response, userId);

      let result;
      try {
        result = safeParseJSON(content);
      } catch {
        return res.status(500).json({ message: "AI 분석 결과를 처리하는 중 오류가 발생했습니다." });
      }

      return res.json({ success: true, matches: result.matches || [] });
    } catch (error: any) {
      console.error("Trainer match error:", error?.message || error);
      return res.status(500).json({ message: "AI 트레이너 매칭 중 오류가 발생했습니다." });
    }
  });
}
