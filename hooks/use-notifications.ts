"use client";

import { useEffect, useState } from "react";

type NotificationTone = "info" | "success" | "warning" | "danger";

type NotificationItem = {
  id: number;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
  actionUrl: string | null;
};

function mapTone(type: string): NotificationTone {
  if (type === "danger") return "danger";
  if (type === "warning") return "warning";
  if (type === "success") return "success";
  return "info";
}

export function useNotifications() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = async () => {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (!response.ok) {
        setItems([]);
        return;
      }

      const payload = (await response.json()) as { data?: NotificationItem[] };
      setItems(Array.isArray(payload.data) ? payload.data : []);
    } catch (error) {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void fetchNotifications();
    }, 0);

    const intervalId = window.setInterval(() => {
      void fetchNotifications();
    }, 60000);

    return () => {
      window.clearTimeout(timerId);
      window.clearInterval(intervalId);
    };
  }, []);

  const unreadCount = items.filter((item) => !item.isRead).length;

  const markAsRead = async (id: number) => {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
    );
    await fetch(`/api/notifications/${id}`, { method: "PATCH" });
  };

  const markAllAsRead = async () => {
    setItems((current) => current.map((item) => ({ ...item, isRead: true })));
    await fetch("/api/notifications/read-all", { method: "PATCH" });
  };

  const removeNotification = async (id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
    await fetch(`/api/notifications/${id}`, { method: "DELETE" });
  };

  const mappedItems = items.map((item) => ({
    id: item.id,
    title: item.title,
    description: item.message,
    tone: mapTone(item.type),
    createdAt: item.createdAt,
    href: item.actionUrl ?? undefined,
    status: item.isRead ? "مقروء" : "جديد",
  }));

  return {
    items: mappedItems,
    latestItems: mappedItems.slice(0, 10),
    unreadCount,
    markAsRead,
    removeNotification,
    markAllAsRead,
    loading,
    refresh: fetchNotifications,
  };
}
