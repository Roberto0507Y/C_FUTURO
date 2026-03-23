import { apiRequest } from "./http";

export type NotificationItem = {
  id: number;
  type: string;
  title: string;
  message: string;
  link_url?: string | null;
  read_at?: string | null;
  created_at: string;
  course_id?: number | null;
  course_name?: string | null;
  actor_first_name?: string | null;
  actor_last_name?: string | null;
};

export type NotificationsResponse = {
  unread: number;
  items: NotificationItem[];
};

export async function fetchNotifications(limit = 12, unreadOnly = false): Promise<NotificationsResponse> {
  const qs = new URLSearchParams();
  qs.set("limit", String(limit));
  if (unreadOnly) qs.set("unread", "1");

  const res = await apiRequest(`/api/notifications?${qs.toString()}`);
  const data = (res.data || {}) as any;

  return {
    unread: Number(data.unread || 0),
    items: Array.isArray(data.items) ? (data.items as NotificationItem[]) : [],
  };
}

export async function fetchNotificationChanges(sinceId: number, limit = 20): Promise<NotificationsResponse> {
  const qs = new URLSearchParams();
  qs.set("limit", String(limit));
  if (Number.isFinite(sinceId) && sinceId > 0) qs.set("sinceId", String(sinceId));

  const res = await apiRequest(`/api/notifications?${qs.toString()}`);
  const data = (res.data || {}) as any;

  return {
    unread: Number(data.unread || 0),
    items: Array.isArray(data.items) ? (data.items as NotificationItem[]) : [],
  };
}

export async function markNotificationRead(id: number) {
  if (!Number.isFinite(id)) return;
  await apiRequest(`/api/notifications/${id}/read`, { method: "PUT" });
}

export async function markAllNotificationsRead() {
  await apiRequest(`/api/notifications/read-all`, { method: "PUT" });
}
