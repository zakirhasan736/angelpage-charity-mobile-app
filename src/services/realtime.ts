import { io, type Socket } from 'socket.io-client';
import { apiBase } from './api';

export function socketOrigin() {
  return apiBase.replace(/\/api\/?$/, '');
}

let socket: Socket | null = null;

export function connectRealtime(token: string) {
  const current = socket?.auth as { token?: string } | undefined;
  if (socket && current?.token === token) return;
  disconnectRealtime();
  socket = io(socketOrigin(), {
    auth: { token },
    transports: ['websocket'],
  });
}

export function disconnectRealtime() {
  socket?.removeAllListeners();
  socket?.disconnect();
  socket = null;
}

export function joinConversation(conversationId: string) {
  socket?.emit('join-conversation', conversationId);
}

export function leaveConversation(conversationId: string) {
  socket?.emit('leave-conversation', conversationId);
}

export function emitTyping(conversationId: string, userId: string, isTyping: boolean) {
  socket?.emit('typing', { conversationId, userId, isTyping });
}

export function onRealtime(event: string, handler: (payload: Record<string, unknown>) => void) {
  socket?.on(event, handler);
  return () => {
    socket?.off(event, handler);
  };
}
