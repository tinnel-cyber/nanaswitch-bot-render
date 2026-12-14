import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Video, 
  Globe, 
  Radio, 
  Calendar, 
  Clock, 
  Sparkles, 
  KeyRound, 
  Check, 
  RefreshCw, 
  Copy, 
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { LivePlatformProvider, LiveSessionConfig } from '../../../../../types';
import { generateLiveMeeting } from '../../../../../services/externalIntegrationsService';
import { playTapBeep, playValidationBeep } from '../../../../../utils/audio';

export interface LiveSessionConfigModalProps {
  isOpen: boolean;
  nodeId: string;
  initialTitle?: string;
  initialConfig?: LiveSessionConfig;
  onClose: () => void;
  onSave: (nodeId: string, title: string, config: LiveSessionConfig) => void;
}

export const LiveSessionConfigModal: React.FC<LiveSessionConfigModalProps> = ({
  isOpen,
  nodeId,
  initialTitle = 'Session Directe Interactive',
  initialConfig,
  onClose,
  onSave
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [provider, setProvider] = useState<LivePlatformProvider>(initialConfig?.provider || 'DAILY');
  const [scheduledAt, setScheduledAt] = useState(
    initialConfig?.scheduledAt || new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 16)
  );
  const [durationMinutes, setDurationMinutes] = useState<number>(initialConfig?.durationMinutes || 60);
  const [meetingUrl, setMeetingUrl] = useState(initialConfig?.meetingUrl || '');
  const [meetingId, setMeetingId] = useState(initialConfig?.meetingId || '');
  const [passcode, setPasscode] = useState(initialConfig?.passcode || '');
  const [jitsiServerDomain, setJitsiServerDomain] = useState(
    initialConfig?.jitsiServerDomain && initialConfig.jitsiServerDomain !== 'meet.jit.si'
      ? initialConfig.jitsiServerDomain
      : ''
  );
  const [jitsiRoomName, setJitsiRoomName] = useState(initialConfig?.jitsiRoomName || '');
  const [isAutoRecord, setIsAutoRecord] = useState(initialConfig?.isAutoRecordEnabled ?? true);
  const [autoMarkCompleted, setAutoMarkCompleted] = useState(initialConfig?.autoMarkCompletedOnEnd ?? true);
  const [availableWebinars, setAvailableWebinars] = useState<any[]>([]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/lms/webinars')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.webinars)) {
          setAvailableWebinars(json.webinars);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const detectProviderFromUrl = (rawUrl: string): LivePlatformProvider | null => {
    const lower = rawUrl.trim().toLowerCase();
    if (!lower) return null;
    if (lower.includes('meet.google.com') || lower.includes('g.co/meet')) return 'GOOGLE_MEET';
    if (lower.includes('zoom.us') || lower.includes('zoom.com')) return 'ZOOM';
    if (lower.includes('jit.si') || lower.includes('jitsi')) return 'JITSI';
    if (lower.includes('daily.co')) return 'DAILY';
    return null;
  };

  const handleMeetingUrlChange = (rawUrl: string) => {
    setMeetingUrl(rawUrl);
    const detected = detectProviderFromUrl(rawUrl);
    if (detected && detected !== provider) {
      setProvider(detected);
    }
    const trimmed = rawUrl.trim();
    if (trimmed) {
      if (detected === 'GOOGLE_MEET') {
        const match = trimmed.match(/meet\.google\.com\/([a-z0-9-]+)/i);
        if (match?.[1]) setMeetingId(match[1]);
      } else if (detected === 'ZOOM') {
        const match = trimmed.match(/\/(?:j|wc|s)\/(\d+)/i);
        if (match?.[1]) setMeetingId(match[1]);
      } else if (detected === 'JITSI') {
        try {
          const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
          setJitsiServerDomain(parsed.hostname || 'meet.jit.si');
          const room = parsed.pathname.replace(/^\/+/, '');
          if (room) {
            setJitsiRoomName(room);
            setMeetingId(room);
          }
        } catch {
          // ignore invalid partial url
        }
      }
    }
  };

  const handleGenerateMeeting = async () => {
    playTapBeep();
    setIsGenerating(true);

    try {
      const trimmedExisting = meetingUrl.trim();
      const detectedFromExisting = detectProviderFromUrl(trimmedExisting);
      const effectiveProvider = detectedFromExisting || provider;
      if (detectedFromExisting && detectedFromExisting !== provider) {
        setProvider(detectedFromExisting);
      }

      const generated = await generateLiveMeeting(effectiveProvider, {
        title: title || 'Session Directe',
        scheduledAt,
        durationMinutes,
        instructorId: 'telecom-master-instructor'
      });

      // Si l'utilisateur a déjà collé son propre lien (ex: Google Meet, Zoom, etc.), on le conserve !
      const hasCustomPastedUrl =
        trimmedExisting.length > 0 &&
        !trimmedExisting.includes('/wameet?room=');

      setMeetingUrl(hasCustomPastedUrl ? trimmedExisting : (generated.meetingUrl || ''));
      setMeetingId(meetingId.trim() || generated.meetingId || '');
      setPasscode(passcode.trim() || generated.passcode || '');
      if (!hasCustomPastedUrl && generated.jitsiServerDomain) setJitsiServerDomain(generated.jitsiServerDomain);
      if (!hasCustomPastedUrl && generated.jitsiRoomName) setJitsiRoomName(generated.jitsiRoomName);
      if (generated.isAutoRecordEnabled !== undefined) setIsAutoRecord(generated.isAutoRecordEnabled);

      playValidationBeep();
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playTapBeep();

    const trimmedUrl = meetingUrl.trim();
    const detectedProvider = detectProviderFromUrl(trimmedUrl) || provider;

    const finalConfig: LiveSessionConfig = {
      provider: detectedProvider,
      scheduledAt,
      durationMinutes,
      meetingUrl: trimmedUrl || `/wameet?room=live-${Date.now().toString().slice(-4)}`,
      meetingId: meetingId.trim() || `meet-${Date.now().toString().slice(-4)}`,
      passcode: passcode || 'nana2026',
      jitsiServerDomain: detectedProvider === 'JITSI' ? jitsiServerDomain : undefined,
      jitsiRoomName: detectedProvider === 'JITSI' ? jitsiRoomName : undefined,
      isAutoRecordEnabled: isAutoRecord,
      autoMarkCompletedOnEnd: autoMarkCompleted
    };

    playValidationBeep();
    onSave(nodeId, title, finalConfig);
    onClose();
  };

  const handleCopyLink = () => {
    if (!meetingUrl) return;
    navigator.clipboard.writeText(meetingUrl);
    setCopiedLink(true);
    playValidationBeep();
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-white backdrop-blur-md overflow-y-auto overscroll-contain">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="w-full max-w-xl bg-white border border-[#E2E8F0] rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto"
        >
          {/* Header */}
          <div className="px-6 py-5 bg-[#F8F9FA] border-b border-[#E2E8F0] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
                <Radio className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-[#0F172A]">Configuration de la Session Directe</h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 border border-emerald-500/30 text-[10px] font-bold">
                    LIVE STREAMING
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Connectez Daily.co, Zoom, Google Meet ou Jitsi Meet à votre cursus
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#F8F9FA] hover:bg-slate-100 text-slate-500 hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveSubmit} className="p-6 space-y-5 overflow-y-auto max-h-[75vh]">
            {/* Import 1-clic d'un Webinaire synchronisé depuis CreateWebinarModal */}
            {availableWebinars.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                <label className="block text-[11px] font-black uppercase tracking-wider text-emerald-700">
                  🔗 Importer un Webinaire déjà programmé ({availableWebinars.length})
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const picked = availableWebinars.find((w) => w.id === e.target.value);
                    if (!picked) return;
                    playValidationBeep();
                    setTitle(picked.title || title);
                    if (picked.scheduledAt) setScheduledAt(String(picked.scheduledAt).slice(0, 16));
                    if (picked.durationMinutes) setDurationMinutes(Number(picked.durationMinutes) || 60);
                    setMeetingUrl(picked.meetingUrl || `/wameet?room=${encodeURIComponent(picked.id)}&embed=1`);
                    setMeetingId(picked.id);
                    setJitsiRoomName(picked.id);
                    setJitsiServerDomain('');
                    setProvider('JITSI');
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F9FA] border border-emerald-500/40 text-xs text-[#0F172A] font-bold focus:outline-none"
                >
                  <option value="">-- Choisir un webinaire à synchroniser dans ce cours --</option>
                  {availableWebinars.map((w) => (
                    <option key={w.id} value={w.id}>
                      🔴 {w.title} ({w.durationMinutes || 60} min)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Titre de la leçon Live */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Titre de la Masterclass / Session Live
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Masterclass Direct : Rapprochement bancaire USSD"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-[#0F172A] text-xs font-bold focus:border-emerald-500 focus:outline-none transition"
                required
              />
            </div>

            {/* Sélecteur de Plateforme Fournisseur */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Fournisseur de Visioconférence (Sans coupure 5 min)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'DAILY', label: 'Daily.co (Natif)', icon: <Video className="w-3.5 h-3.5 text-emerald-400" /> },
                  { id: 'ZOOM', label: 'Zoom Video', icon: <Video className="w-3.5 h-3.5 text-blue-400" /> },
                  { id: 'GOOGLE_MEET', label: 'Google Meet', icon: <Globe className="w-3.5 h-3.5 text-teal-400" /> },
                  { id: 'JITSI', label: 'WaMeet (Illimité)', icon: <Radio className="w-3.5 h-3.5 text-cyan-400" /> },
                ].map((p) => {
                  const isSelected = provider === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        setProvider(p.id as LivePlatformProvider);
                      }}
                      className={`p-3 rounded-2xl border text-left transition flex flex-col gap-1.5 cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-500/15 border-emerald-500 text-white shadow-lg shadow-emerald-500/10'
                          : 'bg-[#F8F9FA] border-[#E2E8F0] text-slate-500 hover:text-[#0F172A] hover:border-[#E2E8F0]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        {p.icon}
                        {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                      </div>
                      <span className="text-xs font-black truncate">{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date & Durée */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Date et Heure Planifiée
                </label>
                <div className="relative">
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-[#0F172A] text-xs font-mono focus:border-emerald-500 focus:outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Durée Estimée (Minutes)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={15}
                    max={360}
                    step={15}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(parseInt(e.target.value) || 60)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-[#0F172A] text-xs font-mono focus:border-emerald-500 focus:outline-none transition"
                  />
                </div>
              </div>
            </div>

            {/* Bouton Magique : Génération Automatique des Liens */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-950/40 via-purple-950/40 to-slate-950 border border-indigo-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 text-[#1D4ED8] text-xs font-black">
                  <Sparkles className="w-4 h-4 text-[#1D4ED8]" />
                  <span>
                    {provider === 'DAILY' || provider === 'JITSI' 
                      ? 'Génération Instantanée Salle Sécurisée' 
                      : `Connexion Compte ${provider}`}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {provider === 'DAILY'
                    ? "Crée une salle active sur l'infrastructure souveraine Daily.co avec jeton cryptographique."
                    : provider === 'JITSI'
                    ? "Provisionne une salle Jitsi Meet chiffrée de bout en bout sans installation requise."
                    : `Pour ${provider}, collez votre lien de réunion créé depuis votre compte officiel.`}
                </p>
              </div>

              {(provider === 'DAILY' || provider === 'JITSI') && (
                <button
                  type="button"
                  onClick={handleGenerateMeeting}
                  disabled={isGenerating}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white font-black text-xs transition shadow-md shadow-emerald-600/30 flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
                  <span>{isGenerating ? 'Création de la salle...' : 'Créer la Salle Live'}</span>
                </button>
              )}
            </div>

            {/* Détails de la Réunion Générée */}
            <div className="space-y-4 p-4 rounded-2xl bg-[#F8F9FA] border border-[#E2E8F0]">
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1.5">
                  <span>URL de la Réunion (Meeting URL)</span>
                  {meetingUrl && (
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="text-emerald-400 hover:text-emerald-700 flex items-center gap-1 text-[11px] cursor-pointer"
                    >
                      {copiedLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedLink ? 'Copié !' : 'Copier'}</span>
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={meetingUrl}
                  onChange={(e) => handleMeetingUrlChange(e.target.value)}
                  placeholder="Collez votre lien (Google Meet, Zoom, Jitsi, Daily.co) ou cliquez sur Générer..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] text-xs font-mono focus:border-emerald-500 focus:outline-none transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    ID de Réunion (Meeting ID)
                  </label>
                  <input
                    type="text"
                    value={meetingId}
                    onChange={(e) => setMeetingId(e.target.value)}
                    placeholder="Ex: 849 392 1029"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Code Secret / Passcode
                  </label>
                  <input
                    type="text"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Ex: 894021"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] text-xs font-mono"
                  />
                </div>
              </div>

              {provider === 'JITSI' && (
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Serveur Jitsi
                  </label>
                  <input
                    type="text"
                    value={jitsiServerDomain}
                    onChange={(e) => setJitsiServerDomain(e.target.value)}
                    placeholder="meet.jit.si"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] text-xs font-mono"
                  />
                </div>
              )}
            </div>

            {/* Options additionnelles */}
            <div className="space-y-3">
              <label className="flex items-center gap-3 p-3 rounded-2xl bg-[#F8F9FA] border border-[#E2E8F0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoMarkCompleted}
                  onChange={(e) => setAutoMarkCompleted(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-[#E2E8F0] cursor-pointer"
                />
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-[#0F172A]">
                    Validation Automatique par Webhook
                  </span>
                  <p className="text-[10.5px] text-slate-500">
                    Marque la leçon comme terminée pour les apprenants dès la fin du live.
                  </p>
                </div>
              </label>
            </div>

            {/* Boutons Footer */}
            <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-slate-500 hover:text-[#0F172A] text-xs font-bold transition cursor-pointer"
              >
                Annuler
              </button>

              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/30 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Enregistrer la Session Live</span>
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default LiveSessionConfigModal;
