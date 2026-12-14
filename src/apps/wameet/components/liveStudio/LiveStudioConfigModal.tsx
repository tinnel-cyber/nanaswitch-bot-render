import React, { useState } from 'react';
import {
  X,
  ShoppingBag,
  Gavel,
  Users,
  Lock,
  Calendar,
  Share2,
  Radio,
  Video,
  Mic,
  Tag,
  LayoutGrid,
  Check,
  ArrowLeft,
} from 'lucide-react';
import { LiveSession, LiveBadgeColor } from '../../../../types/liveSession';
import { StoreProductItem } from '../../../../components/storeBuilder/types';
import { LiveProductCarousel } from '../live/LiveProductCarousel';
import { playTapBeep, playValidationBeep } from '../../../../utils/audio';

export type LiveStudioModalKey =
  | 'shopping'
  | 'formation'
  | 'webinaire'
  | 'coaching'
  | 'banners'
  | 'scenes'
  | 'camera'
  | 'mic'
  | 'session'
  | null;

export type LiveStudioSceneLayout = 'solo' | 'split' | 'grid4' | 'pip' | 'coaching';

interface LiveStudioConfigModalProps {
  modalKey: LiveStudioModalKey;
  onClose: () => void;
  session: LiveSession;
  sceneLayout: LiveStudioSceneLayout;
  onChangeSceneLayout: (layout: LiveStudioSceneLayout) => void;
  plaqueOverlayMode: 'overlay' | 'popup';
  onTogglePlaqueMode: () => void;
  isBroadcasterActive: boolean;
  onToggleBroadcaster: () => void;
  lowDataMode: boolean;
  onToggleLowData: () => void;
  bannerTitle: string;
  tickerText: string;
  onSaveBannerTicker: (title: string, ticker: string, badgeLabel: string, badgeColor: LiveBadgeColor) => void;
  onPinProduct: (prod: StoreProductItem) => void;
  onUnpinProduct: () => void;
  onOpenFunnel: (prod: StoreProductItem) => void;
  onLaunchAuction: (params: {
    productId?: string;
    productName: string;
    productImage?: string;
    startingPrice: number;
    minStep: number;
    durationSeconds: number;
  }) => void;
  onOpenAffiliatePayouts: () => void;
  onUpdateAccessGate: (cfg: { isPaid: boolean; accessPrice: number; accessLabel: string }) => void;
  onOpenBookingModal: () => void;
  onOpenShareModal: () => void;
  onOpenMultistreamModal: () => void;
  onOpenPackSlides?: () => void;
  onOpenLiveShopCarousel?: () => void;
  onOpenChatTab: (tab: 'chat' | 'qa' | 'quiz' | 'assignment') => void;
  onBackToStore: () => void;
}

const MODAL_TITLES: Record<Exclude<LiveStudioModalKey, null>, { kicker: string; title: string }> = {
  shopping: { kicker: 'Module Métier', title: 'Live Shopping, Enchères & Affiliés' },
  formation: { kicker: 'Module Métier', title: 'Formation Live & Accès VIP' },
  webinaire: { kicker: 'Module Métier', title: 'Webinaire Pro & Prise de Parole' },
  coaching: { kicker: 'Module Métier', title: 'Coaching 1-to-1 & Rendez-vous' },
  banners: { kicker: 'Production Studio', title: 'Bannières, Ticker & Badge Live' },
  scenes: { kicker: 'Production Studio', title: 'Scènes, Layouts & Mode Plaques' },
  camera: { kicker: 'Config Matériel', title: 'Caméra, Diffusion WHIP & Replay' },
  mic: { kicker: 'Config Matériel', title: 'Micro, Audio & Basse Data 3G' },
  session: { kicker: 'Session Live', title: 'Paramètres & Partage de la Session' },
};

export const LiveStudioConfigModal: React.FC<LiveStudioConfigModalProps> = ({
  modalKey,
  onClose,
  session,
  sceneLayout,
  onChangeSceneLayout,
  plaqueOverlayMode,
  onTogglePlaqueMode,
  isBroadcasterActive,
  onToggleBroadcaster,
  lowDataMode,
  onToggleLowData,
  bannerTitle,
  tickerText,
  onSaveBannerTicker,
  onPinProduct,
  onUnpinProduct,
  onOpenFunnel,
  onLaunchAuction,
  onOpenAffiliatePayouts,
  onUpdateAccessGate,
  onOpenBookingModal,
  onOpenShareModal,
  onOpenMultistreamModal,
  onOpenPackSlides,
  onOpenLiveShopCarousel,
  onOpenChatTab,
  onBackToStore,
}) => {
  const [shoppingTab, setShoppingTab] = useState<'catalog' | 'auction' | 'affiliates'>('catalog');
  const [auctionProductId, setAuctionProductId] = useState<string>(session.products?.[0]?.id || '');
  const [auctionStartPrice, setAuctionStartPrice] = useState<number>(
    Number(session.products?.[0]?.price || 5000)
  );
  const [auctionStep, setAuctionStep] = useState<number>(1000);
  const [auctionDuration, setAuctionDuration] = useState<number>(180);

  const [isPaid, setIsPaid] = useState<boolean>(Boolean(session.isPaid));
  const [accessPrice, setAccessPrice] = useState<number>(Number(session.accessPrice || 5000));
  const [accessLabel, setAccessLabel] = useState<string>(session.accessLabel || 'Accès Formation Live');

  const [editBannerTitle, setEditBannerTitle] = useState<string>(bannerTitle);
  const [editTickerText, setEditTickerText] = useState<string>(tickerText);
  const [editBadgeLabel, setEditBadgeLabel] = useState<string>(session.customBadgeLabel || 'EN DIRECT');
  const [editBadgeColor, setEditBadgeColor] = useState<LiveBadgeColor>(session.customBadgeColor || 'red');

  if (!modalKey) return null;

  const meta = MODAL_TITLES[modalKey];

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: 'rgba(6, 11, 24, 0.58)', backdropFilter: 'blur(5px)' }}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[86dvh] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        style={{
          background: 'var(--nlp-bg-surface)',
          border: '1px solid var(--nlp-border-strong)',
          color: 'var(--nlp-text-main)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-4 py-3 flex items-center justify-between shrink-0"
          style={{ borderBottom: '1px solid var(--nlp-border)' }}
        >
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--nlp-gold-bright)' }}>
              {meta.kicker}
            </div>
            <div className="text-sm sm:text-base font-extrabold">{meta.title}</div>
          </div>
          <button type="button" onClick={onClose} className="nlp-btn nlp-btn-sm nlp-btn-ghost">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto nlp-scroll space-y-3.5 text-xs">
          {/* 1. LIVE SHOPPING + ENCHÈRES + AFFILIÉS */}
          {modalKey === 'shopping' && (
            <>
              <div className="flex gap-1.5 p-1 rounded-xl" style={{ background: 'var(--nlp-bg-elevated)' }}>
                {[
                  { id: 'catalog', label: 'Catalogue & Épingler', icon: ShoppingBag },
                  { id: 'auction', label: 'Enchères Live', icon: Gavel },
                  { id: 'affiliates', label: 'Affiliés', icon: Users },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setShoppingTab(t.id as any);
                    }}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition ${
                      shoppingTab === t.id ? 'bg-[#0F296D] text-white' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <t.icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              {shoppingTab === 'catalog' && (
                <div className="space-y-2.5">
                  {onOpenLiveShopCarousel && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenLiveShopCarousel();
                      }}
                      className="nlp-btn nlp-btn-gold w-full py-2.5"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>🛍️ Carrousel Plein Écran (Images, Vidéos &amp; Zoom)</span>
                    </button>
                  )}
                  <p className="opacity-75">
                    Épinglez un produit de votre boutique pour le pousser immédiatement en plaque flottante sur les écrans spectateurs.
                  </p>
                  <LiveProductCarousel
                    products={session.products || []}
                    pinnedProductId={session.pinnedProductId}
                    whatsappPhone={session.whatsappPhone}
                    isHost={true}
                    onOpenFunnel={(p) => {
                      onOpenFunnel(p);
                      onClose();
                    }}
                    onPinProduct={(p) => {
                      onPinProduct(p);
                      onClose();
                    }}
                    onUnpinProduct={onUnpinProduct}
                  />
                </div>
              )}

              {shoppingTab === 'auction' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="font-bold opacity-80">Produit mis aux enchères</label>
                    <select
                      value={auctionProductId}
                      onChange={(e) => {
                        setAuctionProductId(e.target.value);
                        const found = session.products?.find((p) => p.id === e.target.value);
                        if (found) setAuctionStartPrice(Number(found.price || 5000));
                      }}
                      className="w-full rounded-xl px-3 py-2 outline-none"
                      style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                    >
                      {(session.products || []).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.price} F CFA)
                        </option>
                      ))}
                      {(session.products || []).length === 0 && <option value="">Aucun produit dans la boutique</option>}
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <label className="font-bold opacity-80">Mise départ (F)</label>
                      <input
                        type="number"
                        value={auctionStartPrice}
                        onChange={(e) => setAuctionStartPrice(Number(e.target.value) || 1000)}
                        className="w-full rounded-xl px-2.5 py-2 outline-none"
                        style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold opacity-80">Palier min (F)</label>
                      <input
                        type="number"
                        value={auctionStep}
                        onChange={(e) => setAuctionStep(Number(e.target.value) || 500)}
                        className="w-full rounded-xl px-2.5 py-2 outline-none"
                        style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold opacity-80">Durée (sec)</label>
                      <input
                        type="number"
                        value={auctionDuration}
                        onChange={(e) => setAuctionDuration(Math.max(30, Number(e.target.value) || 180))}
                        className="w-full rounded-xl px-2.5 py-2 outline-none"
                        style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const prod = session.products?.find((p) => p.id === auctionProductId);
                      onLaunchAuction({
                        productId: prod?.id,
                        productName: prod?.name || 'Lot Enchère Live',
                        productImage: prod?.imageUrl,
                        startingPrice: auctionStartPrice,
                        minStep: auctionStep,
                        durationSeconds: auctionDuration,
                      });
                      onClose();
                    }}
                    className="nlp-btn nlp-btn-gold w-full py-2.5"
                  >
                    <Gavel className="w-4 h-4" />
                    <span>Lancer l’Enchère en Direct</span>
                  </button>
                </div>
              )}

              {shoppingTab === 'affiliates' && (
                <div className="space-y-3">
                  <p className="opacity-80">
                    Suivez les ventes apportées par vos affiliés Live et déclenchez leurs paiements Mobile Money.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAffiliatePayouts();
                    }}
                    className="nlp-btn nlp-btn-primary w-full py-2.5"
                  >
                    <Users className="w-4 h-4" />
                    <span>Ouvrir le suivi &amp; paiements Affiliés</span>
                  </button>
                </div>
              )}
            </>
          )}

          {/* 2. FORMATION LIVE & BILLETTERIE VIP */}
          {modalKey === 'formation' && (
            <div className="space-y-3">
              <label className="flex items-center justify-between p-3 rounded-xl cursor-pointer" style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border)' }}>
                <span className="font-bold flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-600" />
                  <span>Activer le Sas d’Accès Payant (Billetterie VIP)</span>
                </span>
                <input
                  type="checkbox"
                  checked={isPaid}
                  onChange={(e) => setIsPaid(e.target.checked)}
                  className="w-4 h-4 cursor-pointer"
                />
              </label>
              {isPaid && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="font-bold opacity-80">Prix du billet (XOF)</label>
                    <input
                      type="number"
                      min={500}
                      value={accessPrice}
                      onChange={(e) => setAccessPrice(Number(e.target.value) || 0)}
                      className="w-full rounded-xl px-3 py-2 outline-none"
                      style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold opacity-80">Libellé de l’accès</label>
                    <input
                      type="text"
                      value={accessLabel}
                      onChange={(e) => setAccessLabel(e.target.value)}
                      className="w-full rounded-xl px-3 py-2 outline-none"
                      style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                    />
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playValidationBeep();
                    onUpdateAccessGate({ isPaid, accessPrice, accessLabel });
                    onClose();
                  }}
                  className="nlp-btn nlp-btn-emerald flex-1 py-2.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Enregistrer l’accès</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChatTab('assignment');
                  }}
                  className="nlp-btn nlp-btn-ghost flex-1 py-2.5"
                >
                  Ressources &amp; Devoirs PDF
                </button>
              </div>
              {onOpenPackSlides && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPackSlides();
                  }}
                  className="nlp-btn nlp-btn-primary w-full py-2.5"
                >
                  <span>📦 Ouvrir Packs PLR &amp; Slides de Cours Défilantes</span>
                </button>
              )}
            </div>
          )}

          {/* 3. WEBINAIRE PRO */}
          {modalKey === 'webinaire' && (
            <div className="space-y-3">
              <p className="opacity-80">
                Gérez les questions-réponses (Q&amp;A) et les demandes de prise de parole audio/vidéo des participants.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChatTab('qa');
                  }}
                  className="nlp-btn nlp-btn-primary py-2.5"
                >
                  Ouvrir Q&amp;A &amp; Mains levées
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChatTab('chat');
                  }}
                  className="nlp-btn nlp-btn-ghost py-2.5"
                >
                  Ouvrir Chat Direct
                </button>
              </div>
            </div>
          )}

          {/* 4. COACHING 1-TO-1 */}
          {modalKey === 'coaching' && (
            <div className="space-y-3">
              <p className="opacity-80">
                Configurez vos créneaux de Coaching 1-to-1 ou basculez la scène en mode Coaching privé WebRTC.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBookingModal();
                  }}
                  className="nlp-btn nlp-btn-primary py-2.5"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Gérer les RDV 1-to-1</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeSceneLayout('coaching');
                    onClose();
                  }}
                  className="nlp-btn nlp-btn-gold py-2.5"
                >
                  Activer Scène Coaching 1-to-1
                </button>
              </div>
            </div>
          )}

          {/* 5. BANNIÈRES & TICKER */}
          {modalKey === 'banners' && (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="font-bold opacity-80">Titre du bandeau sur scène</label>
                <input
                  type="text"
                  value={editBannerTitle}
                  onChange={(e) => setEditBannerTitle(e.target.value)}
                  placeholder="Ex: Offre spéciale en cours..."
                  className="w-full rounded-xl px-3 py-2 outline-none"
                  style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold opacity-80">Texte du ticker défilant</label>
                <input
                  type="text"
                  value={editTickerText}
                  onChange={(e) => setEditTickerText(e.target.value)}
                  placeholder="Ex: Paiement Mobile Money sécurisé • Livraison suivie..."
                  className="w-full rounded-xl px-3 py-2 outline-none"
                  style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-bold opacity-80">Badge Live</label>
                  <input
                    type="text"
                    value={editBadgeLabel}
                    onChange={(e) => setEditBadgeLabel(e.target.value)}
                    className="w-full rounded-xl px-3 py-2 outline-none"
                    style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold opacity-80">Couleur badge</label>
                  <select
                    value={editBadgeColor}
                    onChange={(e) => setEditBadgeColor(e.target.value as LiveBadgeColor)}
                    className="w-full rounded-xl px-3 py-2 outline-none"
                    style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                  >
                    <option value="red">Rouge Direct</option>
                    <option value="blue">Bleu Royal</option>
                    <option value="emerald">Vert Émeraude</option>
                    <option value="amber">Or / Ambre</option>
                  </select>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playValidationBeep();
                  onSaveBannerTicker(editBannerTitle, editTickerText, editBadgeLabel, editBadgeColor);
                  onClose();
                }}
                className="nlp-btn nlp-btn-primary w-full py-2.5"
              >
                <Tag className="w-4 h-4" />
                <span>Appliquer sur la scène</span>
              </button>
            </div>
          )}

          {/* 6. SCÈNES & LAYOUTS */}
          {modalKey === 'scenes' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'solo', label: 'Solo Cam' },
                  { id: 'split', label: 'Split 2' },
                  { id: 'grid4', label: 'Grille Webinaire 4' },
                  { id: 'pip', label: 'Partage Écran + PiP' },
                  { id: 'coaching', label: 'Coaching 1-to-1' },
                ].map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      onChangeSceneLayout(sc.id as LiveStudioSceneLayout);
                    }}
                    className={`nlp-scene-chip py-2.5 text-center ${sceneLayout === sc.id ? 'active' : ''}`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5 inline mr-1.5" />
                    {sc.label}
                  </button>
                ))}
              </div>
              <button type="button" onClick={onTogglePlaqueMode} className="nlp-btn nlp-btn-ghost w-full py-2">
                Mode Plaques actuel : {plaqueOverlayMode === 'overlay' ? 'Overlay (Discret)' : 'Popup (Centré)'}
              </button>
            </div>
          )}

          {/* 7. CAMÉRA & MICRO */}
          {(modalKey === 'camera' || modalKey === 'mic') && (
            <div className="space-y-3">
              <p className="opacity-80">
                Démarrez votre caméra/micro WebRTC WHIP avec enregistrement replay automatique (MediaRecorder) directement sur la scène.
              </p>
              <button
                type="button"
                onClick={() => {
                  onToggleBroadcaster();
                  onClose();
                }}
                className={`nlp-btn w-full py-2.5 ${isBroadcasterActive ? 'nlp-btn-danger' : 'nlp-btn-primary'}`}
              >
                {modalKey === 'camera' ? <Video className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{isBroadcasterActive ? 'Couper la diffusion WHIP' : 'Activer Caméra & Micro (WHIP + Replay)'}</span>
              </button>
              <button type="button" onClick={onToggleLowData} className="nlp-btn nlp-btn-ghost w-full py-2">
                Mode Basse Data (Audio seul 3G) : {lowDataMode ? 'ACTIF' : 'Inactif'}
              </button>
            </div>
          )}

          {/* 8. PARAMÈTRES SESSION */}
          {modalKey === 'session' && (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShareModal();
                }}
                className="nlp-btn nlp-btn-primary w-full py-2.5"
              >
                <Share2 className="w-4 h-4" />
                <span>Partager le lien &amp; Invitations</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMultistreamModal();
                }}
                className="nlp-btn nlp-btn-ghost w-full py-2.5"
              >
                <Radio className="w-4 h-4" />
                <span>Relais Multi-Stream RTMP (YouTube, FB, TikTok)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBackToStore();
                }}
                className="nlp-btn nlp-btn-ghost w-full py-2.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Retour à la boutique</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LiveStudioConfigModal;
