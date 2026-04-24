import type { AppNotification } from "@/types/notification";

const NOTIFICATIONS_META_KEY = "humanity-system.notifications-meta";
const NOTIFICATIONS_EVENT = "humanity-system:notifications-change";

interface NotificationsMetaState {
  readIds: string[];
  hiddenIds: string[];
}

const defaultState: NotificationsMetaState = {
  readIds: [],
  hiddenIds: [],
};

export function readNotificationsMeta() {
  if (typeof window === "undefined") {
    return defaultState;
  }

  const raw = window.localStorage.getItem(NOTIFICATIONS_META_KEY);
  if (!raw) {
    return defaultState;
  }

  try {
    const parsed = JSON.parse(raw) as NotificationsMetaState;
    return {
      readIds: parsed.readIds ?? [],
      hiddenIds: parsed.hiddenIds ?? [],
    };
  } catch {
    window.localStorage.removeItem(NOTIFICATIONS_META_KEY);
    return defaultState;
  }
}

export function writeNotificationsMeta(state: NotificationsMetaState) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    NOTIFICATIONS_META_KEY,
    JSON.stringify({
      readIds: state.readIds.slice(0, 300),
      hiddenIds: state.hiddenIds.slice(0, 300),
    }),
  );
  window.dispatchEvent(new Event(NOTIFICATIONS_EVENT));
}

export function subscribeToNotifications(onChange: () => void) {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const handleChange = () => onChange();
  window.addEventListener("storage", handleChange);
  window.addEventListener(NOTIFICATIONS_EVENT, handleChange);

  return () => {
    window.removeEventListener("storage", handleChange);
    window.removeEventListener(NOTIFICATIONS_EVENT, handleChange);
  };
}

export function applyNotificationState(items: Omit<AppNotification, "status">[]) {
  const meta = readNotificationsMeta();
  const hidden = new Set(meta.hiddenIds);
  const read = new Set(meta.readIds);

  return items
    .filter((item) => !hidden.has(item.id))
    .map((item) => ({
      ...item,
      status: read.has(item.id) ? "مقروء" : "جديد",
    })) satisfies AppNotification[];
}

export function markNotificationRead(id: string) {
  const meta = readNotificationsMeta();
  if (meta.readIds.includes(id)) {
    return;
  }

  writeNotificationsMeta({
    ...meta,
    readIds: [id, ...meta.readIds],
  });
}

export function deleteNotification(id: string) {
  const meta = readNotificationsMeta();
  if (meta.hiddenIds.includes(id)) {
    return;
  }

  writeNotificationsMeta({
    readIds: meta.readIds,
    hiddenIds: [id, ...meta.hiddenIds],
  });
}
