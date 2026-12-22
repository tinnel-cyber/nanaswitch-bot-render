import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabaseClient } from '../../lib/supabase';

export interface CollabPeer {
  clientId: string;
  userName: string;
  color: string;
  activePageId?: string;
  selectedBlockId?: string | null;
  cursor?: { x: number; y: number } | null;
  updatedAt: number;
}

interface UseBuilderCollaborationParams {
  enabled: boolean;
  roomId: string;
  userName: string;
  activePageId: string;
  selectedBlockId: string | null;
  funnelCanvasData: Record<string, any[]>;
  customPages: any[];
  customizationSettings: Record<string, any>;
  onRemoteSync: (payload: {
    funnelCanvasData?: Record<string, any[]>;
    customPages?: any[];
    customizationSettings?: Record<string, any>;
  }) => void;
}

const PEER_COLORS = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#06b6d4',
  '#ef4444'
];

export function useBuilderCollaboration({
  enabled,
  roomId,
  userName,
  activePageId,
  selectedBlockId,
  funnelCanvasData,
  customPages,
  customizationSettings,
  onRemoteSync
}: UseBuilderCollaborationParams) {
  const [peers, setPeers] = useState<CollabPeer[]>([]);
  const [isConnected, setIsConnected] = useState(false);

  const clientIdRef = useRef<string>(
    `usr_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36).slice(-4)}`
  );
  const myColorRef = useRef<string>(
    PEER_COLORS[Math.floor(Math.random() * PEER_COLORS.length)]
  );
  const channelRef = useRef<any>(null);
  const isApplyingRemoteRef = useRef<boolean>(false);
  const lastCursorSentRef = useRef<number>(0);
  const syncTimerRef = useRef<any>(null);
  const onRemoteSyncRef = useRef(onRemoteSync);
  onRemoteSyncRef.current = onRemoteSync;

  useEffect(() => {
    if (!enabled || !roomId) {
      setIsConnected(false);
      setPeers([]);
      return;
    }

    let supa: any = null;
    try {
      supa = getSupabaseClient();
    } catch {
      return;
    }

    const cleanRoom = roomId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const channel = supa.channel(`appsforger_collab_${cleanRoom}`, {
      config: {
        presence: { key: clientIdRef.current }
      }
    });
    channelRef.current = channel;

    const refreshPresence = () => {
      try {
        const state = channel.presenceState() || {};
        const list: CollabPeer[] = [];
        Object.entries(state).forEach(([key, entries]: [string, any]) => {
          if (key === clientIdRef.current) return;
          const latest = Array.isArray(entries) && entries.length > 0 ? entries[entries.length - 1] : null;
          if (latest) {
            list.push({
              clientId: key,
              userName: latest.userName || 'Collaborateur',
              color: latest.color || '#3b82f6',
              activePageId: latest.activePageId,
              selectedBlockId: latest.selectedBlockId || null,
              cursor: latest.cursor || null,
              updatedAt: latest.updatedAt || Date.now()
            });
          }
        });
        setPeers(list);
      } catch {}
    };

    channel
      .on('presence', { event: 'sync' }, refreshPresence)
      .on('presence', { event: 'join' }, refreshPresence)
      .on('presence', { event: 'leave' }, refreshPresence)
      .on('broadcast', { event: 'canvas_sync' }, (msg: any) => {
        const payload = msg?.payload;
        if (!payload || payload.senderId === clientIdRef.current) return;
        isApplyingRemoteRef.current = true;
        try {
          onRemoteSyncRef.current({
            funnelCanvasData: payload.funnelCanvasData,
            customPages: payload.customPages,
            customizationSettings: payload.customizationSettings
          });
        } finally {
          setTimeout(() => {
            isApplyingRemoteRef.current = false;
          }, 80);
        }
      })
      .on('broadcast', { event: 'cursor_move' }, (msg: any) => {
        const payload = msg?.payload;
        if (!payload || payload.senderId === clientIdRef.current) return;
        setPeers((prev) =>
          prev.map((p) =>
            p.clientId === payload.senderId
              ? { ...p, cursor: payload.cursor, activePageId: payload.activePageId, updatedAt: Date.now() }
              : p
          )
        );
      })
      .subscribe(async (status: string) => {
        if (status === 'SUBSCRIBED') {
          setIsConnected(true);
          try {
            await channel.track({
              userName: userName || 'Créateur',
              color: myColorRef.current,
              activePageId,
              selectedBlockId,
              cursor: null,
              updatedAt: Date.now()
            });
          } catch {}
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          setIsConnected(false);
        }
      });

    return () => {
      channelRef.current = null;
      setIsConnected(false);
      try {
        supa.removeChannel(channel);
      } catch {}
    };
  }, [enabled, roomId]);

  // Mettre à jour la présence quand page / bloc / nom change
  useEffect(() => {
    if (!enabled || !isConnected || !channelRef.current) return;
    try {
      channelRef.current.track({
        userName: userName || 'Créateur',
        color: myColorRef.current,
        activePageId,
        selectedBlockId,
        updatedAt: Date.now()
      });
    } catch {}
  }, [enabled, isConnected, userName, activePageId, selectedBlockId]);

  // Diffuser les modifications du canvas aux autres collaborateurs (debounced 140ms)
  useEffect(() => {
    if (!enabled || !isConnected || !channelRef.current) return;
    if (isApplyingRemoteRef.current) return;

    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      if (!channelRef.current || isApplyingRemoteRef.current) return;
      try {
        channelRef.current.send({
          type: 'broadcast',
          event: 'canvas_sync',
          payload: {
            senderId: clientIdRef.current,
            funnelCanvasData,
            customPages,
            customizationSettings
          }
        });
      } catch {}
    }, 140);

    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [enabled, isConnected, funnelCanvasData, customPages, customizationSettings]);

  const broadcastCursor = useCallback(
    (x: number, y: number) => {
      if (!enabled || !isConnected || !channelRef.current) return;
      const now = Date.now();
      if (now - lastCursorSentRef.current < 55) return;
      lastCursorSentRef.current = now;
      try {
        channelRef.current.send({
          type: 'broadcast',
          event: 'cursor_move',
          payload: {
            senderId: clientIdRef.current,
            activePageId,
            cursor: { x, y }
          }
        });
      } catch {}
    },
    [enabled, isConnected, activePageId]
  );

  const getShareUrl = useCallback(() => {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    url.searchParams.set('collab', roomId);
    return url.toString();
  }, [roomId]);

  return {
    peers,
    isConnected,
    myColor: myColorRef.current,
    broadcastCursor,
    getShareUrl
  };
}
