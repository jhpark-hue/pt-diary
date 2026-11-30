type Listener = () => void;

const likedSet = new Set<string>();
const countMap: Record<string, number> = {};
const listeners = new Set<Listener>();

function notify() {
  listeners.forEach((l) => l());
}

export function initCount(id: string, initial: number) {
  if (!(id in countMap)) countMap[id] = initial;
}

export function isLiked(id: string) {
  return likedSet.has(id);
}

export function getCount(id: string) {
  return countMap[id] ?? 0;
}

export function toggle(id: string) {
  if (likedSet.has(id)) {
    likedSet.delete(id);
    countMap[id] = Math.max(0, (countMap[id] ?? 0) - 1);
  } else {
    likedSet.add(id);
    countMap[id] = (countMap[id] ?? 0) + 1;
  }
  notify();
}

export function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
