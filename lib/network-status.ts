/**
 * Lightweight app-wide network status tracker.
 *
 * The app has no NetInfo dependency; instead, any API-layer fetch failure
 * that looks like a connectivity problem (fetch rejecting before a response
 * arrives) reports "offline" here, and any successful response reports
 * "online". The OfflineBanner subscribes to this and additionally polls the
 * server while offline so the banner auto-dismisses when connectivity
 * returns.
 */

type Listener = (offline: boolean) => void;

let offline = false;
const listeners = new Set<Listener>();

export function getIsOffline(): boolean {
  return offline;
}

export function subscribeNetworkStatus(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setOffline(next: boolean) {
  if (offline === next) return;
  offline = next;
  listeners.forEach((l) => {
    try {
      l(offline);
    } catch {}
  });
}

export function reportNetworkError() {
  setOffline(true);
}

export function reportNetworkSuccess() {
  setOffline(false);
}

/**
 * True when an error thrown by fetch indicates the request never reached the
 * server (DNS failure, connection refused, airplane mode), as opposed to an
 * HTTP error response which our wrappers throw as `Error("<status>: ...")`.
 */
export function isNetworkError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  // HTTP errors thrown by throwIfResNotOk look like "404: Not Found"
  if (/^\d{3}:/.test(error.message)) return false;
  return (
    error.name === "TypeError" ||
    /network|fetch|connect|abort|timeout|internet|offline/i.test(error.message)
  );
}
