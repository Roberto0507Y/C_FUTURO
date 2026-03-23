export type AppEvent =
  | "courses_changed"
  | "enrollments_changed"
  | "users_changed"
  | "payments_changed";

type Listener = () => void;

const listeners = new Map<AppEvent, Set<Listener>>();

export function emitAppEvent(event: AppEvent) {
  const set = listeners.get(event);
  if (!set || set.size === 0) return;
  for (const fn of Array.from(set)) {
    try {
      fn();
    } catch {
      // never break other subscribers
    }
  }
}

export function subscribeAppEvent(event: AppEvent, fn: Listener) {
  let set = listeners.get(event);
  if (!set) {
    set = new Set<Listener>();
    listeners.set(event, set);
  }
  set.add(fn);
  return () => {
    const curr = listeners.get(event);
    if (!curr) return;
    curr.delete(fn);
    if (curr.size === 0) listeners.delete(event);
  };
}
