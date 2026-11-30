/**
 * Cross-platform haptic helper.
 * Lazily requires react-native-haptic-feedback only on native platforms
 * so the native module code never runs inside the web bundle.
 */
import { Platform } from "react-native";

const OPTIONS = { enableVibrateFallback: true, ignoreAndroidSystemSettings: false } as const;

type HapticTrigger =
  | "impactLight"
  | "impactMedium"
  | "impactHeavy"
  | "notificationSuccess"
  | "selection";

function trigger(type: HapticTrigger): void {
  if (Platform.OS === "web") return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const RNHapticFeedback = require("react-native-haptic-feedback").default;
    RNHapticFeedback.trigger(type, OPTIONS);
  } catch {
    // Silently ignore — haptics are non-critical
  }
}

/** Light impact — 버튼 탭, 셀 선택 등 */
export const hapticLight = (): void => trigger("impactLight");

/** Medium impact — 드래그, 스와이프 완료 등 */
export const hapticMedium = (): void => trigger("impactMedium");

/** Success notification — 저장 완료, 제출 성공 등 */
export const hapticSuccess = (): void => trigger("notificationSuccess");
