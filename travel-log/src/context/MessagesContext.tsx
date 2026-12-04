import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Client } from '@stomp/stompjs';
import { useAuth } from './AuthContext';
import { chatSocketUrl, messagesApi, type ChatEvent, type UnreadCounts } from '../services/messagesApi';

type Listener = (event: ChatEvent) => void;

interface MessagesContextValue {
  unread: UnreadCounts;
  connected: boolean;
  // odběr událostí z WebSocketu (nová zpráva, přečtení, píše…); vrací funkci pro odhlášení
  subscribe: (listener: Listener) => () => void;
  sendTyping: (conversationId: number) => void;
  refreshUnread: () => void;
}

const NO_UNREAD: UnreadCounts = { messages: 0, requests: 0 };
const POLL_MS = 30_000;

// mimo poskytovatele (testy jednotlivých komponent) se kontext chová jako bez zpráv
const MessagesContext = createContext<MessagesContextValue>({
  unread: NO_UNREAD, connected: false, subscribe: () => () => {}, sendTyping: () => {}, refreshUnread: () => {},
});

/*
spojení pro zprávy v reálném čase (WebSocket + STOMP) a počty nepřečtených pro odznaky v menu
- token se posílá v rámci STOMP CONNECT; po výpadku se klient sám znovu připojí
- dokud spojení není, počty se jednou za čas dotáhnou dotazem (zprávy se neztratí, jen přijdou později)
*/
export const MessagesProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { token } = useAuth();
  const [unread, setUnread] = useState<UnreadCounts>(NO_UNREAD);
  const [connected, setConnected] = useState(false);
  const listeners = useRef(new Set<Listener>());
  const client = useRef<Client | null>(null);
  const refreshTimer = useRef<number | undefined>(undefined);

  const refreshUnread = useCallback(() => {
    // více událostí těsně po sobě (např. několik zpráv) = jeden dotaz
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => {
      if (!token) return;
      messagesApi.unread(token).then(setUnread).catch(() => { /* odznak je doplněk */ });
    }, 250);
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const stomp = new Client({
      brokerURL: chatSocketUrl(),
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 5000,
      heartbeatIncoming: 20000,
      heartbeatOutgoing: 20000,
      onConnect: () => {
        setConnected(true);
        stomp.subscribe('/user/queue/chat', (frame) => {
          let event: ChatEvent;
          try {
            event = JSON.parse(frame.body) as ChatEvent;
          } catch {
            return;
          }
          if (event.type !== 'TYPING') refreshUnread();
          listeners.current.forEach((listener) => listener(event));
        });
        // co přišlo během výpadku
        refreshUnread();
      },
      onWebSocketClose: () => setConnected(false),
      onStompError: () => setConnected(false),
    });
    client.current = stomp;
    stomp.activate();
    return () => {
      client.current = null;
      setConnected(false);
      void stomp.deactivate();
    };
  }, [token, refreshUnread]);

  // počty po načtení a záložní dotazování bez spojení
  useEffect(() => {
    if (!token) return;
    refreshUnread();
    if (connected) return;
    const timer = window.setInterval(refreshUnread, POLL_MS);
    return () => window.clearInterval(timer);
  }, [token, connected, refreshUnread]);

  useEffect(() => () => window.clearTimeout(refreshTimer.current), []);

  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => { listeners.current.delete(listener); };
  }, []);

  const sendTyping = useCallback((conversationId: number) => {
    const stomp = client.current;
    if (stomp?.connected) stomp.publish({ destination: '/app/typing', body: JSON.stringify({ conversationId }) });
  }, []);

  const value = useMemo(() => ({ unread, connected, subscribe, sendTyping, refreshUnread }),
    [unread, connected, subscribe, sendTyping, refreshUnread]);

  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
};

export const useMessages = () => useContext(MessagesContext);
