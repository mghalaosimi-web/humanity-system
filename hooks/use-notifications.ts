"use client";

import { useEffect, useState } from "react";

export function useNotifications() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setItems(data.data || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000); // refresh every minute
    return () => clearInterval(interval);
  }, []);

  const unreadCount = items.filter((item) => !item.isRead).length;

  const markAsRead = async (id: number) => {
    setItems(items.map(item => item.id === id ? { ...item, isRead: true } : item));
    await fetch(`/api/notifications/${id}`, { method: "PATCH" });
  };

  const removeNotification = async (id: number) => {
    setItems(items.filter(item => item.id !== id));
    await fetch(`/api/notifications/${id}`, { method: "DELETE" });
  };

  return {
    items: items.map(item => ({
      id: item.id,
      title: item.title,
      description: item.message,
      tone: item.type === "danger" ? "danger" : item.type === "warning" ? "warning" : item.type === "success" ? "success" : "info",
      createdAt: item.createdAt,
      href: item.actionUrl,
      status: item.isRead ? "مقروء" : "جديد"
    })),
    unreadCount,
    latestItems: items.slice(0, 10).map(item => ({
      id: item.id,
      title: item.title,
      description: item.message,
      tone: item.type === "danger" ? "danger" : item.type === "warning" ? "warning" : item.type === "success" ? "success" : "info",
      createdAt: item.createdAt,
      href: item.actionUrl,
      status: item.isRead ? "مقروء" : "جديد"
    })),
    markAsRead,
    removeNotification,
    loading
  };
}
