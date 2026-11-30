import { createNavigationContainerRef, CommonActions } from "@react-navigation/native";
import type { RootStackParamList } from "./types";

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export function navNavigate(name: keyof RootStackParamList, params?: any) {
  if (navigationRef.isReady()) {
    navigationRef.navigate(name as any, params);
  }
}

export function navReplace(name: keyof RootStackParamList, params?: any) {
  if (navigationRef.isReady()) {
    navigationRef.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name, params }],
      })
    );
  }
}

export function navGoBack() {
  if (navigationRef.isReady() && navigationRef.canGoBack()) {
    navigationRef.goBack();
  }
}

export function navCanGoBack(): boolean {
  return navigationRef.isReady() ? navigationRef.canGoBack() : false;
}

/** Returns the name of the currently active root-stack screen */
export function getCurrentRootScreen(): string {
  if (!navigationRef.isReady()) return "";
  const state = navigationRef.getState();
  return state?.routes[state.index]?.name ?? "";
}

/** Returns the active tab name if currently inside MemberTabs or TrainerTabs */
export function getCurrentTab(): string {
  if (!navigationRef.isReady()) return "";
  const state = navigationRef.getState();
  const rootRoute = state?.routes[state.index];
  const tabState = rootRoute?.state as any;
  return tabState?.routes?.[tabState?.index ?? 0]?.name ?? "";
}
