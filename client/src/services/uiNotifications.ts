export type UiNotificationItem = {
  id: string;
  title: string;
  body?: string;
  created_at: number;
  href?: string;
};

const KEY = "lms_notifications";
const EVENT = "notifications:changed";

function safeParse(json: string | null): UiNotificationItem[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    if (!Array.isArray(v)) return [];
    return v
      .map((x) => {
        const id = String((x as any)?.id || "");
        const title = String((x as any)?.title || "");
        const body = ((x as any)?.body ?? "") as string;
        const created_at = Number((x as any)?.created_at || 0);
        const href = ((x as any)?.href ?? undefined) as string | undefined;
        if (!id || !title || !Number.isFinite(created_at)) return null;
        return { id, title, body, href, created_at } as UiNotificationItem;
      })
      .filter(Boolean) as UiNotificationItem[];
  } catch {
    return [];
  }
}

function emit(items: UiNotificationItem[]) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { items } }));
}

export function getUiNotifications(): UiNotificationItem[] {
  return safeParse(localStorage.getItem(KEY));
}

export function setUiNotifications(items: UiNotificationItem[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
  emit(items);
}

export function clearUiNotifications() {
  localStorage.removeItem(KEY);
  emit([]);
}

export function addUiNotification(
  n: Omit<UiNotificationItem, "id" | "created_at"> & { id?: string; created_at?: number }
) {
  const items = getUiNotifications();
  const id = n.id || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const created_at = n.created_at ?? Date.now();

  const next: UiNotificationItem = {
    id,
    title: n.title,
    body: n.body,
    href: n.href,
    created_at,
  };

  setUiNotifications([next, ...items].slice(0, 50));
}

export function subscribeUiNotifications(cb: (items: UiNotificationItem[]) => void) {
  const onCustom = (e: Event) => {
    const ce = e as CustomEvent;
    cb((ce.detail && ce.detail.items) || []);
  };

  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cb(getUiNotifications());
  };

  window.addEventListener(EVENT, onCustom);
  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener(EVENT, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}
