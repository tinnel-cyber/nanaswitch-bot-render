/**
 * ==============================================================================
 * Service Frontend : LiveStreamRouterService (Wameet / Nanasore Live Commerce)
 * ==============================================================================
 * 
 * Communique avec le Stream Router intelligent du backend (/api/lives/start) :
 * - Gère la sélection dynamique YouTube Live vs Jitsi Meet HD
 * - Récupère la configuration adaptée au lecteur vidéo du client
 * - Fournit l'état en temps réel du quota quotidien
 */

export type LiveStreamProvider = 'MEDIAMTX' | 'GCORE' | 'YOUTUBE' | 'JITSI' | 'DAILY';

export type LiveRoomModeType = 'WEBINAR' | 'CLASSROOM' | 'MULTISTREAM' | 'SOLO';

export interface StartLiveOptions {
  storeId?: string;
  title?: string;
  description?: string;
  hostName?: string;
  hostAvatar?: string;
  forceProvider?: LiveStreamProvider;
  roomMode?: LiveRoomModeType;
  multistreamEnabled?: boolean;
  expectedViewers?: number;
  isPaid?: boolean;
  youtubeVideoId?: string;
  youtubeUrl?: string;
  metadata?: Record<string, any>;
}

export interface LiveStreamQuotaInfo {
  todayCount: number;
  maxDailyLimit: number;
  date: string;
  quotaExceeded: boolean;
}

export interface StartLiveResponse {
  success: boolean;
  liveId: string;
  storeId: string;
  title: string;
  description?: string;
  hostName?: string;
  hostAvatar?: string;
  provider: LiveStreamProvider;
  providerType: LiveStreamProvider;
  isFallback: boolean;
  failoverReason?: string | null;
  routingReason?: string;
  quotaInfo?: LiveStreamQuotaInfo;
  whipUrl?: string;
  hlsUrl?: string;
  gcore?: {
    streamId?: string;
    whipUrl?: string;
    rtmpUrl?: string;
    srtUrl?: string;
    backupPushUrl?: string;
    hlsUrl?: string;
    dashUrl?: string;
    iframeUrl?: string;
  };
  daily?: {
    roomName: string;
    roomUrl: string;
    embedUrl: string;
    privacy?: string;
  };
  youtube?: {
    videoId: string;
    broadcastId?: string;
    watchUrl: string;
    embedUrl: string;
    rtmp?: {
      streamId: string;
      ingestionAddress: string;
      streamName?: string;
    };
  };
  jitsi?: {
    domain: string;
    roomName: string;
    joinUrl: string;
    embedUrl: string;
    options?: any;
  };
  embedUrl: string;
  streamUrl: string;
  stopToken?: string;
  status: 'live' | 'ended';
  startedAt: string;
  latencyMs?: number;
  error?: string;
}

export interface LiveProviderCapability {
  provider: LiveStreamProvider;
  configured: boolean;
  role: string;
  active: boolean;
}

import { fetchLiveApiWithFailover, buildStoreWhipUrl, buildStoreHlsUrl, getSafeJitsiDomain } from '../config/liveStreamConfig';

/**
 * 1. Déclenche une session Live via le Smart Stream Router (/api/lives/start)
 *    Route automatiquement entre MediaMTX (solo/faible charge), Gcore (multistream/haute charge),
 *    YouTube Live (gratuit illimité), Daily.co (VIP interactif) et Jitsi (classes gratuites).
 */
export async function startLiveStream(options: StartLiveOptions = {}): Promise<StartLiveResponse> {
  const storeSlug = options.storeId || 'nanasore_central_hub';
  const payload = {
    storeId: storeSlug,
    title: options.title || 'Live Shopping Wameet 🔥',
    description: options.description || 'Session de vente en direct',
    hostName: options.hostName || 'Vendeur Wameet',
    hostAvatar: options.hostAvatar,
    forceProvider: options.forceProvider,
    roomMode: options.roomMode,
    multistreamEnabled: options.multistreamEnabled,
    expectedViewers: options.expectedViewers,
    isPaid: options.isPaid,
    youtubeVideoId: options.youtubeVideoId,
    youtubeUrl: options.youtubeUrl,
    metadata: options.metadata || {}
  };

  try {
    const res = await fetchLiveApiWithFailover('/api/lives/start', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      throw new Error(`Erreur serveur ${res.status}: ${res.statusText}`);
    }

    const data: StartLiveResponse = await res.json();
    return data;
  } catch (err: any) {
    console.warn('[LIVE ROUTER CLIENT] Erreur appel API backend, repli local :', err.message);

    if (options.forceProvider === 'JITSI' || options.roomMode === 'CLASSROOM') {
      const domain = getSafeJitsiDomain();
      const roomName = `Nanasore_${storeSlug}_${Date.now()}`.replace(/[^a-zA-Z0-9_-]/g, '');
      const joinUrl = `https://${domain}/${roomName}`;
      return {
        success: true,
        liveId: `live_${storeSlug}_${Date.now()}`,
        storeId: storeSlug,
        title: options.title || 'Session Interactive Wameet',
        provider: 'JITSI',
        providerType: 'JITSI',
        isFallback: true,
        failoverReason: err.message,
        routingReason: 'Repli client Jitsi (mode interactif)',
        jitsi: { domain, roomName, joinUrl, embedUrl: joinUrl },
        embedUrl: joinUrl,
        streamUrl: joinUrl,
        status: 'live',
        startedAt: new Date().toISOString()
      };
    }

    const whipUrl = buildStoreWhipUrl(storeSlug);
    const hlsUrl = buildStoreHlsUrl(storeSlug);

    return {
      success: true,
      liveId: `live_${storeSlug}_${Date.now()}`,
      storeId: storeSlug,
      title: options.title || 'Live Shopping Wameet',
      provider: 'MEDIAMTX',
      providerType: 'MEDIAMTX',
      isFallback: true,
      failoverReason: err.message,
      routingReason: 'Repli client MediaMTX direct',
      whipUrl,
      hlsUrl,
      embedUrl: hlsUrl,
      streamUrl: hlsUrl,
      status: 'live',
      startedAt: new Date().toISOString()
    };
  }
}

/**
 * 2. Récupère le statut du quota quotidien
 */
export async function getLiveStreamQuota(): Promise<LiveStreamQuotaInfo | null> {
  try {
    const res = await fetchLiveApiWithFailover('/api/lives/quota', { method: 'GET' }, { attachAuth: false });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      todayCount: data.currentCount || data.todayCount || 0,
      maxDailyLimit: data.maxLimit || data.maxDailyLimit || 30,
      date: data.today || data.date || new Date().toISOString().split('T')[0],
      quotaExceeded: Boolean(data.quotaExceeded)
    };
  } catch (err) {
    console.warn('[LIVE ROUTER CLIENT] Impossible de lire le quota :', err);
    return null;
  }
}

/**
 * 3. Récupère les fournisseurs configurés sur le routeur backend
 */
export async function getLiveRouterCapabilities(): Promise<{
  providers: LiveProviderCapability[];
  activeRelays: number;
  maxRelays: number;
} | null> {
  try {
    const res = await fetchLiveApiWithFailover('/api/lives/providers', { method: 'GET' }, { attachAuth: false });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * 4. Arrête une session de Live
 */
export async function stopLiveStream(liveId: string): Promise<boolean> {
  try {
    const res = await fetchLiveApiWithFailover(`/api/lives/${encodeURIComponent(liveId)}/stop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ liveId })
    });
    return res.ok;
  } catch (err) {
    console.warn('[LIVE ROUTER CLIENT] Erreur clôture live :', err);
    return false;
  }
}
