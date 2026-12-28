import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CoopClientMessage,
  CoopLiveRoomState,
  CoopServerMessage,
  CoopSlot,
} from './coopProtocol';

const SESSION_KEY = 'twinforge_coop_session_id_v1';

export function getOrCreateCoopSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing && existing.length >= 8) return existing;
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export type SocketStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

interface UseCoopSocketOptions {
  sessionId?: string;
  initialAction:
    | { kind: 'create'; name: string; preferredCode?: string }
    | { kind: 'join'; code: string; name: string }
    | { kind: 'restore'; payload: import('./coopProtocol').CoopRestorePayload };
  onGiftReceived?: (gift: { fromName: string; kind: 'gold' | 'heal'; amount: number; id: string }) => void;
}

export function useCoopSocket({ sessionId, initialAction, onGiftReceived }: UseCoopSocketOptions) {
  const [status, setStatus] = useState<SocketStatus>('connecting');
  const [roomState, setRoomState] = useState<CoopLiveRoomState | null>(null);
  const [yourSlot, setYourSlot] = useState<CoopSlot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const activeCodeRef = useRef<string | null>(
    initialAction.kind === 'join'
      ? initialAction.code
      : initialAction.kind === 'restore'
      ? initialAction.payload.code
      : initialAction.preferredCode ?? null
  );
  const giftCbRef = useRef(onGiftReceived);
  giftCbRef.current = onGiftReceived;
  const closedByUserRef = useRef(false);
  const sessionIdRef = useRef<string>(sessionId || getOrCreateCoopSessionId());

  const send = useCallback((msg: CoopClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    closedByUserRef.current = false;

    const connect = (isReconnect: boolean) => {
      if (closedByUserRef.current) return;
      setStatus(isReconnect ? 'reconnecting' : 'connecting');
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws/coop`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (closedByUserRef.current) {
          ws.close();
          return;
        }
        setStatus('connected');
        setError(null);
        const targetCode = activeCodeRef.current;
        const displayName =
          initialAction.kind === 'restore' ? initialAction.payload.name : initialAction.name;
        if (isReconnect && targetCode) {
          ws.send(
            JSON.stringify({
              type: 'room:join',
              code: targetCode,
              name: displayName,
              sessionId: sessionIdRef.current,
            } satisfies CoopClientMessage)
          );
        } else if (initialAction.kind === 'create') {
          ws.send(
            JSON.stringify({
              type: 'room:create',
              name: initialAction.name,
              sessionId: sessionIdRef.current,
              preferredCode: initialAction.preferredCode,
            } satisfies CoopClientMessage)
          );
        } else if (initialAction.kind === 'restore') {
          ws.send(
            JSON.stringify({
              type: 'room:restore',
              payload: {
                ...initialAction.payload,
                sessionId: sessionIdRef.current,
              },
            } satisfies CoopClientMessage)
          );
        } else {
          ws.send(
            JSON.stringify({
              type: 'room:join',
              code: initialAction.code,
              name: initialAction.name,
              sessionId: sessionIdRef.current,
            } satisfies CoopClientMessage)
          );
        }
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as CoopServerMessage;
          if (msg.type === 'room:state') {
            activeCodeRef.current = msg.state.code;
            setRoomState(msg.state);
            setYourSlot(msg.yourSlot);
            setError(null);
          } else if (msg.type === 'room:error') {
            setError(msg.message);
          } else if (msg.type === 'gift:received') {
            giftCbRef.current?.({
              fromName: msg.fromName,
              kind: msg.kind,
              amount: msg.amount,
              id: msg.id,
            });
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };

      ws.onclose = () => {
        if (closedByUserRef.current) {
          setStatus('disconnected');
          return;
        }
        setStatus('reconnecting');
        reconnectTimerRef.current = window.setTimeout(() => connect(true), 1600);
      };
    };

    connect(false);

    return () => {
      closedByUserRef.current = true;
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
    // Connect once per session mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keepalive ping every 20s so proxies don't idle-drop WebSockets
  useEffect(() => {
    const id = window.setInterval(() => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'ping' }));
      }
    }, 20_000);
    return () => window.clearInterval(id);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return {
    status,
    roomState,
    yourSlot,
    error,
    clearError,
    send,
  };
}
