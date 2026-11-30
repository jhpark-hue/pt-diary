import koCommon from "./ko/common";
import koTabs from "./ko/tabs";
import koHome from "./ko/home";
import koRecords from "./ko/records";
import koPt from "./ko/pt";
import koAi from "./ko/ai";
import koProfile from "./ko/profile";
import koAnalysis from "./ko/analysis";
import koMeal from "./ko/meal";
import koBody from "./ko/body";
import koWorkout from "./ko/workout";
import koForms from "./ko/forms";
import koRecovery from "./ko/recovery";

import enCommon from "./en/common";
import enTabs from "./en/tabs";
import enHome from "./en/home";
import enRecords from "./en/records";
import enPt from "./en/pt";
import enAi from "./en/ai";
import enProfile from "./en/profile";
import enAnalysis from "./en/analysis";
import enMeal from "./en/meal";
import enBody from "./en/body";
import enWorkout from "./en/workout";
import enForms from "./en/forms";
import enRecovery from "./en/recovery";

export const translations = {
  ko: {
    common: koCommon,
    tabs: koTabs,
    home: koHome,
    records: koRecords,
    pt: koPt,
    ai: koAi,
    profile: koProfile,
    analysis: koAnalysis,
    meal: koMeal,
    body: koBody,
    workout: koWorkout,
    forms: koForms,
    recovery: koRecovery,
  },
  en: {
    common: enCommon,
    tabs: enTabs,
    home: enHome,
    records: enRecords,
    pt: enPt,
    ai: enAi,
    profile: enProfile,
    analysis: enAnalysis,
    meal: enMeal,
    body: enBody,
    workout: enWorkout,
    forms: enForms,
    recovery: enRecovery,
  },
};
