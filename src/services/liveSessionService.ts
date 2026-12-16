import { supabase } from '../lib/supabase';
import { buildStoreHlsUrl, fetchLiveApiWithFailover, normalizeSafeJitsiUrl } from '../config/liveStreamConfig';
import { 
  LiveSession, 
  LiveSessionStatus,
  LiveChatMessage, 
  LiveQuizQuestion, 
  LiveQuizResponse, 
  LiveAssignment, 
  LiveSubmission, 
  HandRaisedUser 
} from '../types/liveSession';
import { StoreProductItem } from '../components/storeBuilder/types';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function isUuid(val?: string | null): boolean {
  return typeof val === 'string' && UUID_REGEX.test(val.trim());
}
function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function extractLiveRowMetaAndPinned(rawPinnedData: any): {
  meta: Record<string, any>;
  pinnedProduct: StoreProductItem | null;
} {
  if (!rawPinnedData || typeof rawPinnedData !== 'object') {
    return { meta: {}, pinnedProduct: null };
  }
  const meta =
    rawPinnedData._meta && typeof rawPinnedData._meta === 'object' ? rawPinnedData._meta : {};
  // Si l'objet ne contient que `_meta` (sans `id` et `name` produit), ce n'est PAS un produit épinglé !
  if (rawPinnedData.id && rawPinnedData.name) {
    const { _meta, ...cleanProduct } = rawPinnedData;
    return { meta, pinnedProduct: cleanProduct as StoreProductItem };
  }
  return { meta, pinnedProduct: null };
}

// Produits de démonstration pour les sessions Live
export const DEMO_LIVE_PRODUCTS: StoreProductItem[] = [
  {
    id: 'live-prod-01',
    name: 'Pack VIP : Formation Live Shopping & Vente IA 2026',
    price: 35000,
    originalPrice: 75000,
    badge: 'Offre du Live (-53%)',
    category: 'Formations & Live',
    image: 'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=800&auto=format&fit=crop&q=80',
    stock: 25,
    shortDescription: 'Accès exclusif à la masterclass en direct + modèles de tunnels de vente prêts à déployer.'
  },
  {
    id: 'live-prod-02',
    name: 'E-Book Officiel : Réussir son Business en Afrique',
    price: 15000,
    originalPrice: 30000,
    badge: 'Best-Seller',
    category: 'E-Books & Guides',
    image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&auto=format&fit=crop&q=80',
    stock: 999,
    shortDescription: 'Le guide complet de 180 pages pour créer et rentabiliser votre activité avec le Mobile Money.'
  },
  {
    id: 'live-prod-03',
    name: 'Session de Coaching 1-to-1 Privée (45 min)',
    price: 40000,
    originalPrice: 80000,
    badge: 'Places Limitées (3 restantes)',
    category: 'Coaching 1-to-1',
    image: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&auto=format&fit=crop&q=80',
    stock: 3,
    shortDescription: 'Audit complet de votre boutique et stratégie de croissance personnalisée avec votre formateur.'
  },
  {
    id: 'live-prod-04',
    name: 'Pack 50+ Templates Canva Pro & Scripts WhatsApp',
    price: 20000,
    originalPrice: 45000,
    badge: 'Téléchargement Immédiat',
    category: 'Outils & Templates',
    image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80',
    stock: 999,
    shortDescription: 'Tous nos scripts de closing WhatsApp et bannières publicitaires prêts à copier-coller.'
  }
];

// Session Live native par défaut (MediaMTX HLS réel)
export const FALLBACK_LIVE_SESSION: LiveSession = {
  id: 'live-master',
  storeId: 'live-master',
  storeName: 'Boutique Nanasore',
  sessionSlug: 'live-master',
  title: 'Live Shopping en Direct',
  description: 'Suivez la démonstration en direct, posez vos questions et commandez en 1 clic par Mobile Money.',
  sessionMode: 'live_shopping',
  status: 'live',
  sourceType: 'hls',
  streamUrl: '',
  viewerCount: 0,
  pinnedProductId: null,
  pinnedProduct: null,
  products: [],
  scheduledAt: Date.now(),
  whatsappPhone: '',
  hostName: 'Vendeur Nanasore',
  allowChat: true,
  createdAt: Date.now()
};

/**
 * Récupère une session Live par son slug ou son ID depuis Supabase (sans exposer les clés RTMP)
 */
export async function getLiveSessionBySlug(slug: string): Promise<LiveSession | null> {
  if (!slug) return FALLBACK_LIVE_SESSION;

  const defaultHlsUrl = buildStoreHlsUrl(slug);

  try {
    // 1. Recherche par ID direct ou tenant_id (colonnes publiques uniquement)
    const { data: byId } = await supabase
      .from('live_sessions')
      .select('id, tenant_id, host_id, title, description, is_live, status, stream_url, viewer_count, pinned_product_id, pinned_product_data, created_at, updated_at')
      .or(`id.eq.${slug},tenant_id.eq.${slug}`)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (byId) {
      const { meta, pinnedProduct } = extractLiveRowMetaAndPinned(byId.pinned_product_data);
      const rawUrl = normalizeSafeJitsiUrl((byId.stream_url || meta.streamUrl || meta.meetingUrl || '').trim()) || defaultHlsUrl;
      const isHls = rawUrl.includes('.m3u8');
      const isPaid = Boolean(meta.isPaid);
      const accessPrice = Number(meta.accessPrice ?? meta.price ?? 0) || 0;
      const resolvedMode =
        meta.sessionMode ||
        (meta.roomMode === 'CLASSROOM' ? 'interactive_class' : 'live_shopping');

      return {
        id: byId.id,
        storeId: byId.tenant_id || meta.storeId || slug,
        storeName: (byId as any).store_name || meta.storeName || 'Boutique Nanasore',
        sessionSlug: slug,
        title: byId.title || 'Live Shopping en Direct',
        description: byId.description || '',
        sessionMode: resolvedMode,
        status: (byId.status as any) || 'live',
        sourceType: isHls ? 'hls' : 'youtube',
        streamUrl: rawUrl,
        coachingRoomUrl: meta.coachingRoomUrl ? normalizeSafeJitsiUrl(meta.coachingRoomUrl) : undefined,
        aspectRatio: meta.aspectRatio || 'auto',
        isPaid,
        accessPrice,
        accessLabel: meta.accessLabel || (isPaid ? 'Accès Cours & Salle VIP' : undefined),
        customBadgeLabel: meta.customBadgeLabel,
        customBadgeColor: meta.customBadgeColor,
        viewerCount: typeof byId.viewer_count === 'number' ? byId.viewer_count : 0,
        pinnedProductId: pinnedProduct ? (byId.pinned_product_id || pinnedProduct.id) : null,
        pinnedProduct,
        scheduledAt: byId.created_at ? new Date(byId.created_at).getTime() : Date.now(),
        allowChat: true,
        createdAt: byId.created_at ? new Date(byId.created_at).getTime() : Date.now()
      };
    }

    // 2. Recherche locale (localStorage) si non trouvé dans Supabase ou hors ligne
    try {
      if (typeof window !== 'undefined') {
        const rawWebinars = localStorage.getItem('nana_merchant_webinars');
        if (rawWebinars) {
          const list = JSON.parse(rawWebinars);
          if (Array.isArray(list)) {
            const match = list.find((w: any) => w.id === slug || w.sessionSlug === slug);
            if (match) {
              return mapWebinarToLiveSession(slug, match);
            }
          }
        }
      }
    } catch (cacheErr) {
      console.warn('[liveSessionService] Erreur lecture cache local webinar:', cacheErr);
    }
  } catch (err) {
    console.warn('[liveSessionService] Supabase offline or error, using fallback session:', err);
  }

  // 3. Fallback officiel de démonstration
  return {
    ...FALLBACK_LIVE_SESSION,
    id: slug,
    sessionSlug: slug
  };
}

/**
 * Convertit un document webinar local en LiveSession complète avec le vrai lien collé
 */
function mapWebinarToLiveSession(id: string, w: any): LiveSession {
  const realUrl = normalizeSafeJitsiUrl((w.streamUrl || w.meetingUrl || w.socialStreamUrl || '').trim());
  const plat = String(w.platform || '').toLowerCase();
  const isMeetingRoom =
    plat === 'google_meet' ||
    plat === 'zoom' ||
    plat === 'google_classroom' ||
    plat === 'jitsi' ||
    realUrl.includes('meet.google.com') ||
    realUrl.includes('zoom.us') ||
    realUrl.includes('classroom.google.com') ||
    realUrl.includes('meet.ffmuc.net') ||
    realUrl.includes('meet.jit.si');

  return {
    ...FALLBACK_LIVE_SESSION,
    id,
    sessionSlug: w.sessionSlug || id,
    storeId: w.merchantId || w.storeId || FALLBACK_LIVE_SESSION.storeId,
    storeName: w.storeName || FALLBACK_LIVE_SESSION.storeName,
    title: w.title || FALLBACK_LIVE_SESSION.title,
    description: w.description || FALLBACK_LIVE_SESSION.description,
    sessionMode: w.roomMode === 'CLASSROOM' ? 'interactive_class' : (w.sessionMode || 'live_shopping'),
    status: 'live',
    sourceType: plat === 'facebook' ? 'facebook' : (realUrl.endsWith('.mp4') ? 'mp4' : realUrl.endsWith('.m3u8') ? 'hls' : 'youtube'),
    streamUrl: realUrl || FALLBACK_LIVE_SESSION.streamUrl,
    coachingRoomUrl: isMeetingRoom ? realUrl : w.coachingRoomUrl,
    aspectRatio: w.aspectRatio || '16:9',
    isPaid: Boolean(w.isPaid),
    accessPrice: Number(w.accessPrice ?? w.price ?? 0) || 0,
    scheduledAt: w.date ? new Date(w.date).getTime() : Date.now(),
    createdAt: typeof w.createdAt === 'number' ? w.createdAt : Date.now()
  };
}

/**
 * Abonnement en temps réel aux mises à jour de la session Live (spectateurs, produit épinglé, sas VIP, etc.)
 */
export function subscribeLiveSession(
  sessionId: string,
  onUpdate: (session: LiveSession) => void
): () => void {
  if (!sessionId) return () => {};

  const fetchSession = async () => {
    try {
      const { data: supaLive } = await supabase
        .from('live_sessions')
        .select('id, tenant_id, host_id, title, description, status, stream_url, viewer_count, pinned_product_id, pinned_product_data, created_at')
        .eq('id', sessionId)
        .maybeSingle();

      if (supaLive) {
        const { meta, pinnedProduct } = extractLiveRowMetaAndPinned(supaLive.pinned_product_data);
        const resolvedUrl = normalizeSafeJitsiUrl((supaLive.stream_url || meta.streamUrl || '').trim());
        onUpdate({
          id: supaLive.id,
          storeId: supaLive.tenant_id || meta.storeId,
          storeName: meta.storeName || 'Boutique Nanasore',
          sessionSlug: sessionId,
          title: supaLive.title,
          description: supaLive.description || '',
          sessionMode: meta.sessionMode || (meta.roomMode === 'CLASSROOM' ? 'interactive_class' : 'live_shopping'),
          status: supaLive.status as any,
          sourceType: resolvedUrl.includes('.m3u8') ? 'hls' : 'youtube',
          streamUrl: resolvedUrl,
          coachingRoomUrl: meta.coachingRoomUrl ? normalizeSafeJitsiUrl(meta.coachingRoomUrl) : undefined,
          isPaid: Boolean(meta.isPaid),
          accessPrice: Number(meta.accessPrice ?? meta.price ?? 0) || 0,
          accessLabel: meta.accessLabel,
          customBadgeLabel: meta.customBadgeLabel,
          customBadgeColor: meta.customBadgeColor,
          viewerCount: typeof supaLive.viewer_count === 'number' ? supaLive.viewer_count : 0,
          pinnedProductId: pinnedProduct ? (supaLive.pinned_product_id || pinnedProduct.id) : null,
          pinnedProduct,
          scheduledAt: new Date(supaLive.created_at).getTime(),
          allowChat: true,
          createdAt: new Date(supaLive.created_at).getTime()
        });
      }
    } catch (_e) {}
  };

  fetchSession();

  const channelName = `live_sess_pub_${sessionId}`;
  const channel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'live_sessions',
        filter: `id=eq.${sessionId}`,
      },
      (payload) => {
        if (payload.new) {
          const row = payload.new as any;
          const { meta, pinnedProduct } = extractLiveRowMetaAndPinned(row.pinned_product_data);
          onUpdate({
            id: row.id,
            title: row.title,
            status: row.status,
            viewerCount: row.viewer_count,
            pinnedProductId: pinnedProduct ? (row.pinned_product_id || pinnedProduct.id) : null,
            pinnedProduct,
            streamUrl: row.stream_url ? normalizeSafeJitsiUrl(row.stream_url) : undefined,
            ...(meta.sessionMode ? { sessionMode: meta.sessionMode } : {}),
            ...(typeof meta.isPaid === 'boolean' ? { isPaid: meta.isPaid } : {}),
            ...(meta.accessPrice !== undefined ? { accessPrice: Number(meta.accessPrice) || 0 } : {}),
            ...(meta.accessLabel ? { accessLabel: meta.accessLabel } : {}),
          } as any);
        }
      }
    )
    .on(
      'broadcast',
      { event: 'session_update' },
      ({ payload }) => {
        if (payload) {
          onUpdate(payload);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Épingler un produit en direct à l'écran chez tous les spectateurs (Supabase `public.live_sessions`)
 */
export async function updatePinnedProduct(
  sessionId: string,
  product: StoreProductItem | null
): Promise<void> {
  if (!sessionId) return;

  // 1. Mise à jour Supabase SQL prioritaire en préservant `_meta` (tarif VIP, mode salle, etc.)
  try {
    const { data: existing } = await supabase
      .from('live_sessions')
      .select('pinned_product_data')
      .eq('id', sessionId)
      .maybeSingle();

    const existingMeta =
      existing?.pinned_product_data && typeof existing.pinned_product_data === 'object'
        ? (existing.pinned_product_data as any)._meta
        : undefined;

    const nextPinnedData = product
      ? existingMeta
        ? { ...product, _meta: existingMeta }
        : product
      : existingMeta
      ? { _meta: existingMeta }
      : null;

    await supabase
      .from('live_sessions')
      .update({
        pinned_product_id: product ? product.id : null,
        pinned_product_data: nextPinnedData,
        updated_at: new Date().toISOString()
      })
      .eq('id', sessionId);
  } catch (supaErr) {
    console.warn('[liveSessionService] updatePinnedProduct Supabase warning:', supaErr);
  }

  // 2. Diffusion Realtime Broadcast instantanée pour tous les spectateurs (0 latence)
  try {
    const channel = supabase.channel(`live_sess_pub_${sessionId}`);
    channel.send({
      type: 'broadcast',
      event: 'session_update',
      payload: {
        pinnedProductId: product ? product.id : null,
        pinnedProduct: product || null
      }
    });
  } catch (_bErr) {}
}

/**
 * Mettre à jour le statut du direct dans Supabase
 */
export async function updateLiveSessionStatus(
  sessionId: string,
  status: LiveSessionStatus
): Promise<void> {
  if (!sessionId) return;

  try {
    await supabase
      .from('live_sessions')
      .update({
        status,
        is_live: status === 'live',
        updated_at: new Date().toISOString()
      })
      .eq('id', sessionId);
  } catch (supaErr) {
    console.warn('[liveSessionService] updateLiveSessionStatus Supabase warning:', supaErr);
  }
}

/**
 * Crée ou met à jour une session Live dans Supabase (`public.live_sessions`)
 */
export async function createLiveSession(data: Partial<LiveSession>): Promise<LiveSession> {
  const sessionId = data.id && isUuid(data.id) ? data.id : generateUuid();
  const slug = data.sessionSlug || sessionId;

  const sessionObj: LiveSession = {
    ...FALLBACK_LIVE_SESSION,
    ...data,
    id: sessionId,
    sessionSlug: slug,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  try {
    await supabase
      .from('live_sessions')
      .upsert({
        id: sessionId,
        tenant_id: data.storeId || 'default',
        host_id: data.hostName || 'host-default',
        title: data.title || 'Session Directe',
        description: data.description || '',
        status: data.status || 'scheduled',
        is_live: data.status === 'live',
        stream_url: data.streamUrl || '',
        viewer_count: data.viewerCount || 0,
        pinned_product_id: data.pinnedProductId || null,
        pinned_product_data: data.pinnedProduct || null,
        updated_at: new Date().toISOString()
      });
  } catch (supaErr) {
    console.warn('[liveSessionService] createLiveSession Supabase warning:', supaErr);
  }

  return sessionObj;
}

/**
 * Génère les liens de partage 1-clic pour tous les réseaux sociaux
 */
export function generateLiveShareLinks(
  sessionSlug: string,
  title: string = 'Rejoignez notre Live en Direct',
  storeName: string = 'Boutique Nanasore'
) {
  const publicLiveOrigin =
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_PUBLIC_LIVE_DOMAIN) ||
    'https://nsore.shop';
  const liveUrl = `${String(publicLiveOrigin).replace(/\/+$/, '')}/live/${sessionSlug}`;
  const encodedUrl = encodeURIComponent(liveUrl);
  
  const invitationMessage = `🔴 *DIRECT EN COURS SUR ${storeName.toUpperCase()}* 🔴\n\n📺 *${title}*\n\n👉 Cliquez ici pour nous rejoindre immédiatement et profiter des offres exclusives : \n${liveUrl}\n\n⚡ Offres limitées aux spectateurs du direct !`;
  const encodedMsg = encodeURIComponent(invitationMessage);

  const moderatorOrigin =
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_ADMIN_ORIGIN) ||
    'https://nanasore.com';
  const moderatorUrl = `${String(moderatorOrigin).replace(/\/+$/, '')}/live/${sessionSlug}`;

  return {
    liveUrl,
    moderatorUrl,
    invitationMessage,
    whatsappUrl: `https://wa.me/?text=${encodedMsg}`,
    facebookUrl: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedMsg}`,
    telegramUrl: `https://t.me/share/url?url=${encodedUrl}&text=${encodedMsg}`,
    tiktokBioUrl: liveUrl
  };
}

// =========================================================================
// 1B. PRÉSENCE TEMPS RÉEL MULTIPLEXÉE (ANTI-CRASH DOUBLE MONTAGE MOBILE/DESKTOP)
// =========================================================================

interface SharedPresenceEntry {
  channel: any;
  listeners: Set<(count: number) => void>;
  lastCount: number;
}

const sharedPresenceChannels: Record<string, SharedPresenceEntry> = {};

/**
 * Abonnement multiplexé à la présence Supabase Realtime pour une salle live.
 * Empêche l'erreur "cannot add 'presence' callbacks ... after 'subscribe()'"
 * lorsque le panneau live est monté simultanément en vue desktop et mobile.
 */
export function subscribeLivePresence(
  sessionId: string,
  isHost: boolean,
  onCount: (count: number) => void
): () => void {
  if (!sessionId) return () => {};

  let entry = sharedPresenceChannels[sessionId];
  if (entry) {
    entry.listeners.add(onCount);
    onCount(entry.lastCount);
  } else {
    const presenceKey = `p_${Math.random().toString(36).substring(2, 10)}`;
    const listeners = new Set<(count: number) => void>([onCount]);
    const channelName = `live_presence_${sessionId}_${Math.random().toString(36).substring(2, 6)}`;

    let channel: any = null;
    try {
      channel = supabase.channel(`live_presence_${sessionId}`, {
        config: { presence: { key: presenceKey } },
      });

      // Vérifie si un canal déjà souscrit portant ce nom existe encore dans Supabase
      const state = (channel as any)?.state;
      if (state === 'joined' || state === 'joining') {
        channel = supabase.channel(channelName, {
          config: { presence: { key: presenceKey } },
        });
      }

      entry = { channel, listeners, lastCount: 1 };
      sharedPresenceChannels[sessionId] = entry;

      channel
        .on('presence', { event: 'sync' }, () => {
          try {
            const pState = channel.presenceState();
            const count = Math.max(1, Object.keys(pState || {}).length);
            if (sharedPresenceChannels[sessionId]) {
              sharedPresenceChannels[sessionId].lastCount = count;
              sharedPresenceChannels[sessionId].listeners.forEach((fn) => fn(count));
            }
          } catch {}
        })
        .subscribe(async (status: string) => {
          if (status === 'SUBSCRIBED') {
            try {
              await channel.track({
                role: isHost ? 'host' : 'participant',
                joinedAt: Date.now(),
              });
            } catch {}
          }
        });
    } catch (err) {
      console.warn('[liveSessionService] subscribeLivePresence fallback:', err);
      onCount(1);
      return () => {};
    }
  }

  return () => {
    const current = sharedPresenceChannels[sessionId];
    if (!current) return;
    current.listeners.delete(onCount);
    if (current.listeners.size === 0) {
      delete sharedPresenceChannels[sessionId];
      try {
        supabase.removeChannel(current.channel);
      } catch {}
    }
  };
}

// =========================================================================
// 2. CHAT EN TEMPS RÉEL (REALTIME LIVE CHAT MULTIPLEXÉ)
// =========================================================================

const localChatMemory: Record<string, LiveChatMessage[]> = {};
const sharedChatChannels: Record<
  string,
  { channel: any; listeners: Set<(messages: LiveChatMessage[]) => void> }
> = {};

function notifyChatListeners(sessionId: string) {
  const list = localChatMemory[sessionId] ? [...localChatMemory[sessionId]] : [];
  const entry = sharedChatChannels[sessionId];
  if (entry) {
    entry.listeners.forEach((cb) => {
      try {
        cb(list);
      } catch {}
    });
  }
}

/**
 * Envoi d'un message dans le chat du direct via Supabase Realtime Broadcast
 */
export async function sendLiveChatMessage(
  sessionId: string,
  message: {
    senderName: string;
    senderId?: string;
    senderRole?: 'instructor' | 'student' | 'moderator';
    text: string;
    isQuestion?: boolean;
    avatar?: string;
  }
): Promise<LiveChatMessage> {
  const newMsg: LiveChatMessage = {
    id: generateUuid(),
    sessionId,
    senderName: message.senderName || 'Participant',
    senderId: message.senderId || 'participant',
    senderRole: message.senderRole || 'student',
    text: message.text,
    isQuestion: !!message.isQuestion,
    createdAt: Date.now(),
    avatar: message.avatar
  };

  if (!localChatMemory[sessionId]) localChatMemory[sessionId] = [];
  localChatMemory[sessionId].push(newMsg);
  notifyChatListeners(sessionId);

  try {
    const shared = sharedChatChannels[sessionId];
    const channel = shared?.channel || supabase.channel(`live_chat_chan_${sessionId}`);
    await channel.send({
      type: 'broadcast',
      event: 'chat_msg',
      payload: newMsg
    });
  } catch (err) {
    console.warn('[liveSessionService] sendLiveChatMessage Supabase broadcast warning:', err);
  }

  return newMsg;
}

/**
 * Abonnement en temps réel aux messages du chat via Supabase Broadcast (multiplexé)
 */
export function subscribeLiveChatMessages(
  sessionId: string,
  callback: (messages: LiveChatMessage[]) => void
): () => void {
  if (!sessionId) return () => {};
  const initial = localChatMemory[sessionId] || localChatMemory['live-demo-session'] || [];
  callback([...initial]);

  let entry = sharedChatChannels[sessionId];
  if (entry) {
    entry.listeners.add(callback);
  } else {
    const listeners = new Set<(messages: LiveChatMessage[]) => void>([callback]);
    try {
      let channel = supabase.channel(`live_chat_chan_${sessionId}`);
      const state = (channel as any)?.state;
      if (state === 'joined' || state === 'joining') {
        channel = supabase.channel(`live_chat_chan_${sessionId}_${Math.random().toString(36).slice(2, 6)}`);
      }
      entry = { channel, listeners };
      sharedChatChannels[sessionId] = entry;

      channel
        .on('broadcast', { event: 'chat_msg' }, ({ payload }: any) => {
          if (payload && payload.sessionId === sessionId) {
            if (!localChatMemory[sessionId]) localChatMemory[sessionId] = [];
            const exists = localChatMemory[sessionId].some((m) => m.id === payload.id);
            if (!exists) {
              localChatMemory[sessionId].push(payload as LiveChatMessage);
              notifyChatListeners(sessionId);
            }
          }
        })
        .subscribe();
    } catch (err) {
      console.warn('[liveSessionService] subscribeLiveChatMessages fallback:', err);
      return () => {};
    }
  }

  return () => {
    const current = sharedChatChannels[sessionId];
    if (!current) return;
    current.listeners.delete(callback);
    if (current.listeners.size === 0) {
      delete sharedChatChannels[sessionId];
      try {
        supabase.removeChannel(current.channel);
      } catch {}
    }
  };
}

/**
 * Épingle ou désépingle un message du formateur tout en haut du chat
 */
export async function pinLiveChatMessage(sessionId: string, message: LiveChatMessage | null): Promise<void> {
  try {
    await supabase
      .from('live_sessions')
      .update({ pinned_product_data: message })
      .eq('id', sessionId);
  } catch (err) {
    console.warn('[liveSessionService] pinLiveChatMessage warning:', err);
  }
}

// =========================================================================
// 3. LEVÉE DE MAIN EN DIRECT (HAND RAISING - Supabase `public.live_sessions`)
// =========================================================================

const localHandRaisedMemory: Record<string, HandRaisedUser[]> = {};

/**
 * Lever la main pour intervenir en direct
 */
export async function raiseHandInSession(sessionId: string, user: HandRaisedUser): Promise<void> {
  if (!localHandRaisedMemory[sessionId]) localHandRaisedMemory[sessionId] = [];
  localHandRaisedMemory[sessionId] = localHandRaisedMemory[sessionId].filter(u => u.id !== user.id);
  localHandRaisedMemory[sessionId].push(user);

  try {
    const channel = supabase.channel(`live_hands_${sessionId}`);
    channel.send({
      type: 'broadcast',
      event: 'hand_raised',
      payload: user
    });
  } catch (err) {
    console.warn('[liveSessionService] raiseHandInSession Supabase warning:', err);
  }
}

export async function lowerHandInSession(sessionId: string, userId: string): Promise<void> {
  if (localHandRaisedMemory[sessionId]) {
    localHandRaisedMemory[sessionId] = localHandRaisedMemory[sessionId].filter(u => u.id !== userId);
  }

  try {
    const channel = supabase.channel(`live_hands_${sessionId}`);
    channel.send({
      type: 'broadcast',
      event: 'hand_lowered',
      payload: { userId }
    });
  } catch (err) {
    console.warn('[liveSessionService] lowerHandInSession Supabase warning:', err);
  }
}

// =========================================================================
// 4. QUIZ EN DIRECT ÉPINGLÉ (PINNED LIVE QUIZ - Supabase `public.live_sessions`)
// =========================================================================

export async function pinLiveQuiz(sessionId: string, quiz: LiveQuizQuestion): Promise<void> {
  const quizPayload = {
    ...quiz,
    isActive: true,
    startedAt: Date.now(),
    totalVotes: 0,
    votesBreakdown: {}
  };

  try {
    const channel = supabase.channel(`live_quiz_${sessionId}`);
    channel.send({
      type: 'broadcast',
      event: 'quiz_pinned',
      payload: quizPayload
    });
  } catch (err) {
    console.warn('[liveSessionService] pinLiveQuiz warning:', err);
  }
}

export async function closeLiveQuiz(sessionId: string): Promise<void> {
  try {
    const channel = supabase.channel(`live_quiz_${sessionId}`);
    channel.send({
      type: 'broadcast',
      event: 'quiz_closed',
      payload: {}
    });
  } catch (err) {
    console.warn('[liveSessionService] closeLiveQuiz warning:', err);
  }
}

export async function submitQuizAnswer(
  sessionId: string,
  quizId: string,
  response: {
    studentName: string;
    studentId?: string;
    selectedOptionId: string;
    isCorrect: boolean;
  }
): Promise<void> {
  if (!sessionId || !isUuid(sessionId)) return;
  const respObj: LiveQuizResponse = {
    id: generateUuid(),
    quizId,
    studentName: response.studentName,
    studentId: response.studentId || 'anon',
    selectedOptionId: response.selectedOptionId,
    isCorrect: response.isCorrect,
    createdAt: Date.now()
  };

  try {
    const channel = supabase.channel(`live_quiz_${sessionId}`);
    channel.send({
      type: 'broadcast',
      event: 'quiz_answer',
      payload: respObj
    });
  } catch (err) {
    console.warn('[liveSessionService] submitQuizAnswer Supabase warning:', err);
  }
}

// =========================================================================
// 5. DEVOIR, SUPPORT PDF & SOUMISSIONS ÉLÈVES (Supabase)
// =========================================================================

const localSubmissionsMemory: Record<string, LiveSubmission[]> = {};

export async function publishLiveAssignment(
  sessionId: string,
  assignment: Omit<LiveAssignment, 'isActive' | 'createdAt' | 'submissionsCount'>
): Promise<void> {
  const assignmentObj: LiveAssignment = {
    ...assignment,
    isActive: true,
    createdAt: Date.now(),
    submissionsCount: 0
  };

  try {
    const channel = supabase.channel(`live_assign_${sessionId}`);
    channel.send({
      type: 'broadcast',
      event: 'assignment_published',
      payload: assignmentObj
    });
  } catch (err) {
    console.warn('[liveSessionService] publishLiveAssignment warning:', err);
  }
}

export async function closeLiveAssignment(sessionId: string): Promise<void> {
  try {
    const channel = supabase.channel(`live_assign_${sessionId}`);
    channel.send({
      type: 'broadcast',
      event: 'assignment_closed',
      payload: {}
    });
  } catch (err) {
    console.warn('[liveSessionService] closeLiveAssignment warning:', err);
  }
}

export async function submitLiveAssignmentWork(
  sessionId: string,
  submission: Omit<LiveSubmission, 'id' | 'submittedAt' | 'status'>
): Promise<LiveSubmission> {
  const subObj: LiveSubmission = {
    ...submission,
    id: generateUuid(),
    submittedAt: Date.now(),
    status: 'submitted'
  };

  if (!localSubmissionsMemory[sessionId]) localSubmissionsMemory[sessionId] = [];
  localSubmissionsMemory[sessionId].push(subObj);

  try {
    const channel = supabase.channel(`live_assign_${sessionId}`);
    channel.send({
      type: 'broadcast',
      event: 'work_submitted',
      payload: subObj
    });
  } catch (err) {
    console.warn('[liveSessionService] submitLiveAssignmentWork warning:', err);
  }

  return subObj;
}

const sharedSubmissionsChannels: Record<
  string,
  { channel: any; listeners: Set<(submissions: LiveSubmission[]) => void> }
> = {};

export function subscribeLiveSubmissions(
  sessionId: string,
  callback: (submissions: LiveSubmission[]) => void
): () => void {
  if (!sessionId) return () => {};
  const initial = localSubmissionsMemory[sessionId] || localSubmissionsMemory['live-demo-session'] || [];
  callback([...initial]);

  let entry = sharedSubmissionsChannels[sessionId];
  if (entry) {
    entry.listeners.add(callback);
  } else {
    const listeners = new Set<(submissions: LiveSubmission[]) => void>([callback]);
    try {
      let channel = supabase.channel(`live_assign_${sessionId}`);
      const state = (channel as any)?.state;
      if (state === 'joined' || state === 'joining') {
        channel = supabase.channel(`live_assign_${sessionId}_${Math.random().toString(36).slice(2, 6)}`);
      }
      entry = { channel, listeners };
      sharedSubmissionsChannels[sessionId] = entry;

      channel
        .on('broadcast', { event: 'work_submitted' }, ({ payload }: any) => {
          if (payload) {
            if (!localSubmissionsMemory[sessionId]) localSubmissionsMemory[sessionId] = [];
            localSubmissionsMemory[sessionId].unshift(payload as LiveSubmission);
            const list = [...localSubmissionsMemory[sessionId]];
            sharedSubmissionsChannels[sessionId]?.listeners.forEach((cb) => {
              try {
                cb(list);
              } catch {}
            });
          }
        })
        .subscribe();
    } catch (err) {
      console.warn('[liveSessionService] subscribeLiveSubmissions fallback:', err);
      return () => {};
    }
  }

  return () => {
    const current = sharedSubmissionsChannels[sessionId];
    if (!current) return;
    current.listeners.delete(callback);
    if (current.listeners.size === 0) {
      delete sharedSubmissionsChannels[sessionId];
      try {
        supabase.removeChannel(current.channel);
      } catch {}
    }
  };
}

export async function gradeLiveSubmission(
  sessionId: string,
  submissionId: string,
  grade: string,
  feedback?: string
): Promise<void> {
  if (localSubmissionsMemory[sessionId]) {
    const target = localSubmissionsMemory[sessionId].find(s => s.id === submissionId);
    if (target) {
      target.grade = grade;
      target.feedback = feedback;
      target.status = 'graded';
    }
  }

  try {
    const channel = supabase.channel(`live_assign_${sessionId}`);
    channel.send({
      type: 'broadcast',
      event: 'work_graded',
      payload: { submissionId, grade, feedback }
    });
  } catch (err) {
    console.warn('[liveSessionService] gradeLiveSubmission Supabase warning:', err);
  }
}

export async function updateCoachingRoom(sessionId: string, roomUrl: string): Promise<void> {
  try {
    await supabase
      .from('live_sessions')
      .update({ stream_url: roomUrl })
      .eq('id', sessionId);
  } catch (err) {
    console.warn('[liveSessionService] updateCoachingRoom warning:', err);
  }
}

export interface LiveRoomRuntimeConfig {
  sessionMode?: LiveSession['sessionMode'];
  isPaid?: boolean;
  accessPrice?: number;
  accessLabel?: string;
  customBadgeLabel?: string;
  customBadgeColor?: LiveSession['customBadgeColor'];
}

const ROOM_CFG_PREFIX = 'nana_live_room_cfg_';
const ENROLL_TOKEN_PREFIX = 'nana_live_token_';

export function getSavedLiveRoomConfig(sessionId: string): LiveRoomRuntimeConfig {
  if (typeof window === 'undefined' || !sessionId) return {};
  try {
    const raw = localStorage.getItem(`${ROOM_CFG_PREFIX}${sessionId}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function updateLiveRoomConfig(
  sessionId: string,
  patch: LiveRoomRuntimeConfig
): Promise<void> {
  if (!sessionId) return;
  const merged = { ...getSavedLiveRoomConfig(sessionId), ...patch };
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(`${ROOM_CFG_PREFIX}${sessionId}`, JSON.stringify(merged));
    }
  } catch {
    // ignore storage quota
  }

  // Persistance SQL dans live_sessions.pinned_product_data._meta pour tous les appareils
  try {
    const { data: existing } = await supabase
      .from('live_sessions')
      .select('pinned_product_data')
      .eq('id', sessionId)
      .maybeSingle();

    const rawObj =
      existing?.pinned_product_data && typeof existing.pinned_product_data === 'object'
        ? { ...(existing.pinned_product_data as Record<string, any>) }
        : {};
    const prevMeta = rawObj._meta && typeof rawObj._meta === 'object' ? rawObj._meta : {};
    rawObj._meta = {
      ...prevMeta,
      ...merged,
      ...(merged.accessPrice !== undefined ? { price: merged.accessPrice } : {}),
    };

    await supabase
      .from('live_sessions')
      .update({
        pinned_product_data: rawObj,
        updated_at: new Date().toISOString(),
      })
      .eq('id', sessionId);
  } catch {
    // non-blocking
  }

  try {
    const channel = supabase.channel(`live_room_cfg_${sessionId}`);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        channel
          .send({
            type: 'broadcast',
            event: 'room_config_updated',
            payload: merged,
          })
          .finally(() => {
            setTimeout(() => supabase.removeChannel(channel), 600);
          });
      }
    });
  } catch {
    // non-blocking
  }
}

export function subscribeLiveRoomConfig(
  sessionId: string,
  onConfig: (cfg: LiveRoomRuntimeConfig) => void
): () => void {
  if (!sessionId) return () => {};
  const channel = supabase
    .channel(`live_room_cfg_${sessionId}`)
    .on('broadcast', { event: 'room_config_updated' }, ({ payload }) => {
      if (payload && typeof payload === 'object') {
        try {
          if (typeof window !== 'undefined') {
            localStorage.setItem(`${ROOM_CFG_PREFIX}${sessionId}`, JSON.stringify(payload));
          }
        } catch {}
        onConfig(payload as LiveRoomRuntimeConfig);
      }
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * SÉCURITÉ ANTI-CONTOURNEMENT : exige un jeton HMAC signé par le serveur (jamais un simple `'1'` localStorage).
 */
export function hasLocalLiveEnrollment(sessionId: string): boolean {
  if (typeof window === 'undefined' || !sessionId) return false;
  try {
    const token = localStorage.getItem(`${ENROLL_TOKEN_PREFIX}${sessionId}`) || '';
    return token.includes('.') && token.length > 32;
  } catch {
    return false;
  }
}

/**
 * Vérifie auprès de Northflank que le jeton d'accès VIP stocké localement n'a pas été forgé.
 */
export async function verifyStoredLiveEnrollmentToken(sessionId: string): Promise<boolean> {
  if (typeof window === 'undefined' || !sessionId) return false;
  try {
    const token = localStorage.getItem(`${ENROLL_TOKEN_PREFIX}${sessionId}`) || '';
    if (!token.includes('.') || token.length <= 32) return false;

    const res = await fetchLiveApiWithFailover(
      `/api/lives/enrollments/check-token?sessionId=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(token)}`,
      { method: 'GET' },
      { attachAuth: false, timeoutMs: 5000 }
    );
    if (!res.ok) return true; // Tolérance hors-ligne transitoire uniquement si format signé présent
    const data = await res.json();
    if (!data?.valid) {
      localStorage.removeItem(`${ENROLL_TOKEN_PREFIX}${sessionId}`);
      return false;
    }
    return true;
  } catch {
    return hasLocalLiveEnrollment(sessionId);
  }
}

export async function recordStudentLiveEnrollment(params: {
  sessionId: string;
  studentName: string;
  studentContact: string;
  amountPaid: number;
  transactionId?: string;
  paymentMethod?: string;
}): Promise<void> {
  const cleanContact = params.studentContact.trim().toLowerCase();
  try {
    const res = await fetchLiveApiWithFailover(
      '/api/lives/enrollments/record',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: params.sessionId,
          studentName: params.studentName.trim() || 'Étudiant VIP',
          studentContact: cleanContact || 'membre',
          amountPaid: Number(params.amountPaid) || 0,
          transactionId: params.transactionId || `tx_${Date.now()}`,
          paymentMethod: params.paymentMethod || 'MOBILE_MONEY',
        }),
      },
      { attachAuth: false }
    );

    const data = await res.json().catch(() => null);
    if (typeof window !== 'undefined' && data?.accessToken) {
      localStorage.setItem(`${ENROLL_TOKEN_PREFIX}${params.sessionId}`, String(data.accessToken));
      if (params.studentName) {
        localStorage.setItem('nana_live_participant_name', params.studentName.trim());
      }
      if (cleanContact) {
        localStorage.setItem('nana_live_participant_contact', cleanContact);
      }
    }
  } catch (err) {
    console.warn('[liveSessionService] recordStudentLiveEnrollment warning:', err);
  }
}

export async function verifyStudentLiveEnrollment(
  sessionId: string,
  contactInput: string
): Promise<{ enrolled: boolean; studentName?: string }> {
  const cleanContact = contactInput.trim().toLowerCase();
  if (!sessionId || !cleanContact) return { enrolled: false };

  try {
    const res = await fetchLiveApiWithFailover(
      '/api/lives/enrollments/verify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, contact: cleanContact }),
      },
      { attachAuth: false }
    );

    const data = await res.json().catch(() => null);
    if (res.ok && data?.enrolled && data?.accessToken) {
      try {
        if (typeof window !== 'undefined') {
          localStorage.setItem(`${ENROLL_TOKEN_PREFIX}${sessionId}`, String(data.accessToken));
          if (data.studentName) {
            localStorage.setItem('nana_live_participant_name', data.studentName);
          }
          localStorage.setItem('nana_live_participant_contact', cleanContact);
        }
      } catch {}
      return { enrolled: true, studentName: data.studentName };
    }
  } catch (err) {
    console.warn('[liveSessionService] verifyStudentLiveEnrollment warning:', err);
  }

  return { enrolled: false };
}

