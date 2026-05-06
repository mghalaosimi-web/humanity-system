type ChatEvent = {
  type: "conversation" | "message";
  conversationId: number;
  caseId?: number | null;
  audienceUserIds: number[];
};

const listeners = new Set<(event: ChatEvent) => void>();

export function publishChatEvent(event: ChatEvent) {
  for (const listener of listeners) {
    listener(event);
  }
}

export function subscribeToChatEvents(listener: (event: ChatEvent) => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}
