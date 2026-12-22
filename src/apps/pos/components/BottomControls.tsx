import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Mic, UserCheck, XCircle, BookOpen, Volume2, Sparkles, Loader2, Wifi, WifiOff, Cpu, Lock, Boxes } from 'lucide-react';
import { playValidationBeep, playCancelSound, formatCFA } from '../../../utils/audio';
import { InventoryProduct, CartItem } from '../../../types';
import {
  startAudioRecording,
  stopAudioRecording,
  processVoiceCommand,
  preloadOfflineVoice,
} from '../../../services/voiceRecognitionService';
import { getWhisperStatus, subscribeWhisperStatus, WhisperModelStatus } from '../../../services/whisperEngine';
import { PosColorTheme } from '../theme';

import { FAST_SALE_PRODUCTS } from '../../../data/initialData';

const FRENCH_NUMBER_WORDS: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5,
  six: 6, sept: 7, huit: 8, neuf: 9, dix: 10,
  onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15,
  seize: 16, dixsept: 17, dixhuit: 18, dixneuf: 19, vingt: 20,
  trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100,
};

function normalizeText(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Analyse le texte parlé et associe les articles au stock commerçant (tolérance casse, accents, pluriels).
 */
export function parseAndMatchInventory(
  rawText: string,
  inventory: InventoryProduct[]
): { matched: { product: InventoryProduct; quantity: number }[]; notFound: boolean; spokenText: string } {
  if (!rawText || !rawText.trim()) {
    return { matched: [], notFound: false, spokenText: '' };
  }

  const cleanText = rawText.trim();
  const normalized = normalizeText(cleanText);

  // Pool de recherche : inventaire du commerçant + produits rapides en secours
  const productPool: InventoryProduct[] = inventory && inventory.length > 0
    ? inventory
    : (FAST_SALE_PRODUCTS || []).map((f) => ({
        id: f.id,
        storeId: '',
        name: f.name,
        category: 'Général',
        sellingPrice: f.price,
        costPrice: Math.round(f.price * 0.75),
        stock: 999,
        unit: 'pièce',
        keywords: [f.name.toLowerCase()],
      }));

  const matched: { product: InventoryProduct; quantity: number }[] = [];
  const matchedProductIds = new Set<string>();

  // Découper par segments ("et", "+", virgules) pour supporter les multi-articles (ex: "2 savons et 1 pain")
  const segments = normalized.split(/\s*(?:,|\bet\b|\+|\&)\s*/);

  for (const segment of segments) {
    const trimmedSeg = segment.trim();
    if (!trimmedSeg) continue;

    let bestMatch: { product: InventoryProduct; quantity: number } | null = null;
    let longestMatchLen = 0;

    for (const prod of productPool) {
      if (matchedProductIds.has(prod.id)) continue;

      const normProdName = normalizeText(prod.name);
      const candidateTerms = new Set<string>();
      candidateTerms.add(normProdName);

      // Mots du nom s'ils font au moins 3 caractères (ex: "Savon", "BF")
      normProdName.split(/\s+/).forEach((w) => {
        if (w.length >= 3) candidateTerms.add(w);
      });

      if (Array.isArray(prod.keywords)) {
        prod.keywords.forEach((kw) => {
          const normKw = normalizeText(kw);
          if (normKw.length >= 2) candidateTerms.add(normKw);
        });
      }

      for (const term of candidateTerms) {
        const singularTerm = term.endsWith('s') || term.endsWith('x') ? term.slice(0, -1) : term;
        const termRegex = new RegExp(`\\b${singularTerm}[sx]?\\b`, 'i');

        if (termRegex.test(trimmedSeg) || trimmedSeg.includes(singularTerm)) {
          if (term.length > longestMatchLen) {
            longestMatchLen = term.length;

            let quantity = 1;
            const qtyRegex = new RegExp(
              `(?:^|\\s)(\\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente)\\s*(?:x|de)?\\s*(?:paquets?\\s+(?:de)?|boites?\\s+(?:de)?|sachets?\\s+(?:de)?|sacs?\\s+(?:de)?|bouteilles?\\s+(?:de)?|morceaux?\\s+(?:de)?)?\\s*${singularTerm}`,
              'i'
            );
            const qtyMatch = trimmedSeg.match(qtyRegex);

            if (qtyMatch && qtyMatch[1]) {
              const qVal = qtyMatch[1].toLowerCase();
              quantity = FRENCH_NUMBER_WORDS[qVal] || parseInt(qVal, 10) || 1;
            } else {
              const leadNumMatch = trimmedSeg.match(/^(\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\b/i);
              if (leadNumMatch && leadNumMatch[1]) {
                const leadVal = leadNumMatch[1].toLowerCase();
                quantity = FRENCH_NUMBER_WORDS[leadVal] || parseInt(leadVal, 10) || 1;
              }
            }

            bestMatch = { product: prod, quantity: Math.max(1, quantity) };
          }
        }
      }
    }

    if (bestMatch) {
      matched.push(bestMatch);
      matchedProductIds.add(bestMatch.product.id);
    }
  }

  // Si aucun segment n'a produit de match, tenter sur la phrase entière
  if (matched.length === 0) {
    for (const prod of productPool) {
      const normProdName = normalizeText(prod.name);
      const singularName = normProdName.endsWith('s') || normProdName.endsWith('x')
        ? normProdName.slice(0, -1)
        : normProdName;

      if (new RegExp(`\\b${singularName}[sx]?\\b`, 'i').test(normalized) || normalized.includes(singularName)) {
        let quantity = 1;
        const qtyMatch = normalized.match(new RegExp(`(\\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\\s+.*${singularName}`, 'i'));
        if (qtyMatch && qtyMatch[1]) {
          const qVal = qtyMatch[1].toLowerCase();
          quantity = FRENCH_NUMBER_WORDS[qVal] || parseInt(qVal, 10) || 1;
        }
        matched.push({ product: prod, quantity: Math.max(1, quantity) });
        matchedProductIds.add(prod.id);
        break;
      }
    }
  }

  const notFound = matched.length === 0 && cleanText.length > 0;
  return { matched, notFound, spokenText: cleanText };
}

interface BottomControlsProps {
  onAddVoiceItems: () => void;
  onAddRecognizedItems?: (items: CartItem[]) => void;
  inventory?: InventoryProduct[];
  onOpenCreditModal: () => void;
  onCancelCart: () => void;
  onOpenDebtBook: () => void;
  onOpenInventory?: () => void;
  onOpenVoiceTest?: () => void;
  cartTotal: number;
  cartItemCount: number;
  isCashierMode?: boolean;
  posColorTheme?: PosColorTheme;
}

export const BottomControls: React.FC<BottomControlsProps> = ({
  onAddVoiceItems,
  onAddRecognizedItems,
  inventory = [],
  onOpenCreditModal,
  onCancelCart,
  onOpenDebtBook,
  onOpenInventory,
  onOpenVoiceTest,
  cartTotal,
  cartItemCount,
  isCashierMode,
  posColorTheme = 'royal-white',
}) => {
  const isRoyal = posColorTheme === 'royal-white';
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [activeMode, setActiveMode] = useState<'ONLINE' | 'OFFLINE'>('OFFLINE');
  const [voiceNotification, setVoiceNotification] = useState<string | null>(null);
  const [whisperStatus, setWhisperStatus] = useState<WhisperModelStatus>('IDLE');
  const [whisperProgress, setWhisperProgress] = useState<number>(0);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : false
  );

  const recordingTimerRef = useRef<number | null>(null);
  const isPressingRef = useRef<boolean>(false);
  const pressStartTimeRef = useRef<number>(0);
  const recognitionRef = useRef<any>(null);
  const transcriptRef = useRef<string>('');
  const isListeningRef = useRef<boolean>(false);

  // Monitor online status
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      forceLocalVoiceRef.current = false;
      if (getWhisperStatus().status !== 'READY') preloadOfflineVoice().catch(() => {});
    };
    const handleOffline = () => setIsOnline(false);

    // Précharge Whisper/FFmpeg (mis en cache) dès qu'on est en ligne pour garantir le micro hors-ligne
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      preloadOfflineVoice().catch(() => {});
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Subscribe to Whisper model status
    const unsubscribe = subscribeWhisperStatus((status, progress) => {
      setWhisperStatus(status);
      setWhisperProgress(progress);
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubscribe();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
        recognitionRef.current = null;
      }
      if (recordingTimerRef.current) {
        clearTimeout(recordingTimerRef.current);
      }
    };
  }, []);

  const executeVoiceMatchAndInjection = (spokenText: string) => {
    setIsProcessing(true);
    const { matched, notFound } = parseAndMatchInventory(spokenText, inventory);

    if (matched.length > 0) {
      playValidationBeep();
      const cartItems: CartItem[] = matched.map(({ product, quantity }) => ({
        id: product.id,
        name: product.name,
        price: product.sellingPrice,
        quantity,
        photoUrl: product.photoUrl || (product as any).imageUrl || (product as any).image,
        barcode: product.barcode,
      }));

      if (onAddRecognizedItems) {
        onAddRecognizedItems(cartItems);
      } else {
        onAddVoiceItems();
      }

      const totalGain = matched.reduce((s, m) => s + m.product.sellingPrice * m.quantity, 0);
      const summary = matched.map(({ product, quantity }) => `${quantity}x ${product.name}`).join(' + ');
      setVoiceNotification(`✓ « ${summary} » ajouté (+${formatCFA(totalGain)})`);
    } else if (notFound) {
      playCancelSound();
      setVoiceNotification('Produit non trouvé dans votre stock');
    } else {
      setVoiceNotification('Aucune parole détectée. Réessayez.');
    }

    setIsProcessing(false);

    if (recordingTimerRef.current) clearTimeout(recordingTimerRef.current);
    recordingTimerRef.current = window.setTimeout(() => {
      setVoiceNotification(null);
    }, 3500);
  };

  // Toujours utiliser les dernières props/state dans les callbacks asynchrones de reconnaissance
  const executeRef = useRef(executeVoiceMatchAndInjection);
  executeRef.current = executeVoiceMatchAndInjection;
  const inventoryRef = useRef(inventory);
  inventoryRef.current = inventory;

  const sessionRef = useRef<{ transcript: string; stopRequested: boolean; ended: boolean } | null>(null);
  const watchdogRef = useRef<number | null>(null);
  const toggleModeRef = useRef<boolean>(false);
  const fallbackActiveRef = useRef<boolean>(false);
  const forceLocalVoiceRef = useRef<boolean>(false);

  const clearWatchdog = () => {
    if (watchdogRef.current) {
      clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  };

  const resetVoiceState = () => {
    clearWatchdog();
    toggleModeRef.current = false;
    isListeningRef.current = false;
    isPressingRef.current = false;
    setIsRecording(false);
    setIsProcessing(false);
  };

  const showToast = (msg: string, ms = 3500) => {
    setVoiceNotification(msg);
    if (recordingTimerRef.current) clearTimeout(recordingTimerRef.current);
    recordingTimerRef.current = window.setTimeout(() => setVoiceNotification(null), ms);
  };

  // Moteur de secours (Gemini en ligne / Whisper WASM) quand Web Speech API n'existe pas (Firefox, WebView, etc.)
  const startFallbackRecording = async () => {
    try {
      await startAudioRecording();
      fallbackActiveRef.current = true;
      setIsRecording(true);
      setVoiceNotification("🎙️ À l'écoute... (Dites par ex: 2 savons)");
    } catch {
      resetVoiceState();
      showToast('Autorisez le microphone dans les réglages du navigateur.');
    }
  };

  const stopFallbackRecording = async () => {
    if (!fallbackActiveRef.current) return;
    fallbackActiveRef.current = false;
    setIsRecording(false);
    setIsProcessing(true);
    try {
      const blob = await stopAudioRecording();
      if (!blob) {
        resetVoiceState();
        showToast('Aucun son capté. Réessayez.');
        return;
      }
      const result = await processVoiceCommand(blob, inventoryRef.current, (status) => setProcessingStatus(status));
      setIsProcessing(false);
      setProcessingStatus('');
      if (result.rawText) executeRef.current(result.rawText);
      else showToast('Aucune parole détectée. Réessayez.');
    } catch {
      resetVoiceState();
      showToast("Erreur de traitement vocal. Réessayez.");
    }
  };

  const startListening = () => {
    if (recognitionRef.current || fallbackActiveRef.current || isProcessing) return;

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const offlineNow = typeof navigator !== 'undefined' && !navigator.onLine;
    // Web Speech API (Chrome) exige Internet : hors-ligne on bascule sur l'enregistrement + Whisper local
    if (!SpeechRec || offlineNow || forceLocalVoiceRef.current) {
      startFallbackRecording();
      return;
    }

    const isTouch = typeof navigator !== 'undefined' && (navigator.maxTouchPoints || 0) > 0;
    const session = { transcript: '', stopRequested: false, ended: false };
    sessionRef.current = session;

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'fr-FR';
      // Android Chrome duplique les mots en mode continu : on utilise le mode phrase sur mobile
      recognition.continuous = !isTouch;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        isListeningRef.current = true;
        setIsRecording(true);
        setVoiceNotification("🎙️ À l'écoute... (Dites par ex: 2 savons)");
        if (session.stopRequested) {
          try { recognition.stop(); } catch {}
        }
      };

      recognition.onresult = (event: any) => {
        let text = '';
        if (isTouch) {
          const last = event.results[event.results.length - 1];
          text = last && last[0] ? last[0].transcript : '';
        } else {
          for (let i = 0; i < event.results.length; i++) text += event.results[i][0].transcript + ' ';
        }
        const clean = text.trim();
        if (clean) {
          session.transcript = clean;
          setVoiceNotification(`Entendu : « ${clean} »`);
        }
      };

      recognition.onerror = (errEvent: any) => {
        const code = errEvent?.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          showToast('Autorisez le microphone (cadenas du navigateur → Microphone).', 5000);
        } else if (code === 'audio-capture') {
          showToast('Aucun microphone détecté.');
        } else if (code === 'network') {
          // Réseau coupé : les prochains appuis utiliseront le moteur local (Whisper)
          forceLocalVoiceRef.current = true;
          showToast('Réseau indisponible : mode local activé, appuyez à nouveau.', 4500);
        } else if (code === 'no-speech') {
          showToast("Je n'ai rien entendu. Parlez juste après avoir appuyé.");
        }
      };

      recognition.onend = () => {
        if (session.ended) return;
        session.ended = true;
        if (recognitionRef.current === recognition) recognitionRef.current = null;
        if (sessionRef.current === session) sessionRef.current = null;
        resetVoiceState();
        if (session.transcript) {
          executeRef.current(session.transcript);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();

      // Sécurité : jamais plus de 20 s d'écoute
      clearWatchdog();
      watchdogRef.current = window.setTimeout(() => forceStop(), 20000);
    } catch (err) {
      console.warn('Erreur démarrage SpeechRecognition :', err);
      recognitionRef.current = null;
      sessionRef.current = null;
      resetVoiceState();
      showToast('Micro indisponible. Réessayez.');
    }
  };

  // Arrêt forcé : garantit que le bouton ne reste jamais bloqué
  const forceStop = () => {
    const rec = recognitionRef.current;
    const session = sessionRef.current;
    if (rec) {
      try { rec.abort(); } catch {}
    }
    if (session && !session.ended) {
      session.ended = true;
      const text = session.transcript;
      recognitionRef.current = null;
      sessionRef.current = null;
      resetVoiceState();
      if (text) executeRef.current(text);
    } else {
      recognitionRef.current = null;
      resetVoiceState();
    }
  };

  const requestStop = () => {
    if (fallbackActiveRef.current) {
      stopFallbackRecording();
      return;
    }
    const rec = recognitionRef.current;
    const session = sessionRef.current;
    if (!rec || !session) {
      resetVoiceState();
      return;
    }
    session.stopRequested = true;
    toggleModeRef.current = false;
    if (isListeningRef.current) {
      setIsProcessing(true);
      try { rec.stop(); } catch { forceStop(); return; }
    }
    // Si onend n'arrive pas sous 2,5 s, on débloque le bouton
    clearWatchdog();
    watchdogRef.current = window.setTimeout(() => forceStop(), 2500);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (isProcessing) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}

    // Mode "toucher pour parler" actif : un nouvel appui valide la commande
    if (toggleModeRef.current && (recognitionRef.current || fallbackActiveRef.current)) {
      requestStop();
      return;
    }
    if (isPressingRef.current) return;
    isPressingRef.current = true;
    pressStartTimeRef.current = Date.now();
    setVoiceNotification(null);
    startListening();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    if (!isPressingRef.current) return;
    isPressingRef.current = false;

    const held = Date.now() - pressStartTimeRef.current;
    if (held < 350) {
      // Simple toucher : on reste à l'écoute jusqu'au prochain toucher (ou fin de phrase)
      toggleModeRef.current = true;
      setVoiceNotification("🎙️ À l'écoute... touchez à nouveau pour valider");
      return;
    }
    requestStop();
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isPressingRef.current) return;
    isPressingRef.current = false;
    if (!toggleModeRef.current) requestStop();
  };

  return (
    <div
      className={`h-full flex flex-col justify-between px-3 py-2 border-t relative z-20 select-none overflow-y-auto custom-scrollbar transition-colors ${
        isRoyal
          ? 'bg-[#FFFFFF] border-[#E2E8F0] text-[#0D1B38]'
          : 'bg-gradient-to-b from-[#09142C] via-[#0D1B38] to-[#163166] border-blue-500/35 text-[#F0F7FF]'
      }`}
    >
      {/* Voice speech recognition feedback banner (Toast) */}
      <div className="min-h-6 flex items-center justify-center">
        {voiceNotification ? (
          <div className={`flex items-center gap-1.5 px-3 py-0.5 rounded-full border text-xs font-semibold animate-bounce shadow-sm ${
            isRoyal
              ? 'bg-[#F1F5F9] text-[#1D4ED8] border-[#CBD5E1]'
              : 'bg-blue-500/20 text-blue-200 border-blue-400/40'
          }`}>
            <Volume2 className={`w-3.5 h-3.5 animate-pulse ${isRoyal ? 'text-[#1D4ED8]' : 'text-blue-300'}`} />
            <span className="truncate max-w-[280px] sm:max-w-md">{voiceNotification}</span>
          </div>
        ) : isProcessing ? (
          <div className={`flex items-center gap-1.5 px-3 py-0.5 rounded-full border text-xs font-bold shadow-sm animate-pulse ${
            isRoyal
              ? 'bg-[#F1F5F9] text-[#1D4ED8] border-[#CBD5E1]'
              : 'bg-[#112347] text-cyan-200 border-cyan-400/50'
          }`}>
            <Loader2 className={`w-3.5 h-3.5 animate-spin ${isRoyal ? 'text-[#1D4ED8]' : 'text-cyan-300'}`} />
            <span>{processingStatus || '🎙️ Traitement audio local (Hors-ligne)'}</span>
          </div>
        ) : isRecording ? (
          <div className={`flex items-center gap-2 text-xs font-bold tracking-wide animate-pulse ${isRoyal ? 'text-[#1D4ED8]' : 'text-white'}`}>
            <span className={`w-2 h-2 rounded-full animate-ping ${isRoyal ? 'bg-[#1D4ED8]' : 'bg-white'}`} />
            <span>Écoute en cours... Relâchez pour valider</span>
          </div>
        ) : (
          <div className={`flex items-center gap-2 text-[11px] font-medium ${isRoyal ? 'text-[#475569]' : 'text-blue-200/85'}`}>
            <span>Maintenez le gros bouton micro pour dicter la commande</span>
            <span className="opacity-60">•</span>
            {isOnline ? (
              <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${
                isRoyal
                  ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                  : 'text-emerald-300 bg-emerald-900/50 border-emerald-500/40'
              }`}>
                <Wifi className="w-2.5 h-2.5" /> En ligne
              </span>
            ) : (
              <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${
                isRoyal
                  ? 'text-amber-700 bg-amber-50 border-amber-200'
                  : 'text-amber-200 bg-amber-900/50 border-amber-500/40'
              }`}>
                <WifiOff className="w-2.5 h-2.5" /> 100% Hors-ligne (WASM)
              </span>
            )}
            {whisperStatus === 'DOWNLOADING' && (
              <span className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border ${
                isRoyal
                  ? 'text-[#1D4ED8] bg-[#EFF6FF] border-blue-200'
                  : 'text-blue-200 bg-[#112347] border-[#1E3A6E]'
              }`}>
                <Cpu className="w-2.5 h-2.5 animate-spin" /> Whisper {whisperProgress}%
              </span>
            )}
          </div>
        )}
      </div>

      {/* Main 3-action row: [Crédit Client (Rouge)] | [GIANT MICRO CENTRAL] | [Annuler] */}
      <div className="flex items-center justify-between gap-2.5 py-1">
        {/* Bouton Rouge: Crédit Client */}
        <button
          id="btn-credit-client"
          type="button"
          onClick={onOpenCreditModal}
          className="flex-1 max-w-[100px] sm:max-w-[120px] h-16 sm:h-20 flex flex-col items-center justify-center p-1.5 rounded-2xl bg-gradient-to-b from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 active:scale-95 text-white border border-red-400/50 shadow-md shadow-red-900/20 cursor-pointer transition-transform"
          title="Enregistrer cette vente au Cahier de Dettes"
        >
          <UserCheck className="w-5 h-5 sm:w-6 sm:h-6 mb-1 text-white shrink-0" />
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-center leading-tight">
            Crédit Client
          </span>
          {cartTotal > 0 && (
            <span className="text-[9px] font-mono text-red-100 bg-red-800/70 px-1 rounded mt-0.5">
              À noter
            </span>
          )}
        </button>

        {/* BOUTON MICRO GÉANT CENTRAL (Appuyer pour parler) */}
        <div className="flex-1 flex flex-col items-center justify-center relative">
          {/* Animated soundwaves background when recording */}
          {isRecording && (
            <div className="absolute -inset-4 flex items-center justify-center pointer-events-none">
              {/* Pulsing rings */}
              <div className={`absolute w-24 h-24 rounded-full animate-ping ${isRoyal ? 'bg-[#1D4ED8]/20' : 'bg-blue-500/25'}`} />
              <div className={`absolute w-28 h-28 rounded-full border-2 animate-pulse ${isRoyal ? 'border-[#1D4ED8]/45' : 'border-blue-400/60'}`} />

              {/* Sound wave bars */}
              <div className="absolute flex items-center gap-1.5 z-0">
                <span className="w-1.5 bg-[#1D4ED8] rounded-full animate-[pulse_0.4s_ease-in-out_infinite] h-8" />
                <span className="w-1.5 bg-[#2563EB] rounded-full animate-[pulse_0.6s_ease-in-out_infinite] h-12" />
                <span className="w-1.5 bg-[#1D4ED8] rounded-full animate-[pulse_0.3s_ease-in-out_infinite] h-16" />
                <span className="w-1.5 bg-[#2563EB] rounded-full animate-[pulse_0.5s_ease-in-out_infinite] h-14" />
                <span className="w-1.5 bg-[#1D4ED8] rounded-full animate-[pulse_0.4s_ease-in-out_infinite] h-10" />
              </div>
            </div>
          )}

          <button
            id="btn-push-to-talk"
            type="button"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onContextMenu={(e) => e.preventDefault()}
            style={{ touchAction: 'none', WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' } as React.CSSProperties}
            disabled={isProcessing}
            className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full flex flex-col items-center justify-center relative z-10 cursor-pointer shadow-lg transition-all duration-150 select-none ${
              isProcessing
                ? 'bg-[#1D4ED8] text-white ring-4 ring-[#E2E8F0] shadow-blue-900/20'
                : isRecording
                ? 'bg-[#1E40AF] text-white scale-110 ring-4 ring-[#BFD3F8] shadow-blue-900/25'
                : 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white active:scale-95 ring-4 ring-[#EAE5D9] shadow-blue-900/20'
            }`}
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-8 h-8 sm:w-10 sm:h-10 animate-spin text-white" />
                <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-tight text-center mt-0.5 leading-none px-1 text-white">
                  Traitement
                </span>
              </>
            ) : (
              <>
                <Mic className={`w-8 h-8 sm:w-10 sm:h-10 ${isRecording ? 'animate-bounce text-white' : 'text-white'}`} />
                <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-center mt-0.5 leading-none px-1">
                  {isRecording ? 'Relâcher' : 'Maintenir'}
                </span>
              </>
            )}
          </button>

          {/* Indicateur visuel sous le bouton */}
          {isProcessing ? (
            <span className={`text-[10px] font-bold mt-1 tracking-tight flex items-center gap-1 animate-pulse ${isRoyal ? 'text-[#1D4ED8]' : 'text-white'}`}>
              🎙️ Traitement audio local (Hors-ligne)
            </span>
          ) : (
            <span className={`text-[10px] font-semibold mt-1 tracking-tight ${isRoyal ? 'text-[#475569]' : 'text-blue-200/85'}`}>
              Appuyer pour parler
            </span>
          )}
        </div>

        {/* Bouton: Annuler */}
        <button
          id="btn-annuler-ticket"
          type="button"
          onClick={() => {
            playCancelSound();
            onCancelCart();
          }}
          disabled={cartTotal === 0 && cartItemCount === 0}
          className={`flex-1 max-w-[100px] sm:max-w-[120px] h-16 sm:h-20 flex flex-col items-center justify-center p-1.5 rounded-2xl border transition-all cursor-pointer ${
            cartTotal > 0 || cartItemCount > 0
              ? isRoyal
                ? 'bg-[#F1F5F9] hover:bg-[#E2E8F0] active:scale-95 text-[#1D4ED8] border-[#CBD5E1] shadow-xs'
                : 'bg-[#112347] hover:bg-[#172E5C] active:scale-95 text-blue-50 border-blue-400/50 shadow-md'
              : isRoyal
              ? 'bg-[#F8F9FA] text-[#8DA3CC] border-[#E3ECFA] cursor-not-allowed opacity-75'
              : 'bg-[#163166]/60 text-blue-300/60 border-blue-500/25 cursor-not-allowed opacity-60'
          }`}
          title="Vider le ticket en cours"
        >
          <XCircle className={`w-5 h-5 sm:w-6 sm:h-6 mb-1 shrink-0 ${
            cartTotal > 0 || cartItemCount > 0
              ? isRoyal ? 'text-[#1D4ED8]' : 'text-blue-200'
              : isRoyal ? 'text-[#8DA3CC]' : 'text-blue-300/60'
          }`} />
          <span className="font-extrabold text-[11px] sm:text-xs tracking-tight text-center leading-tight flex items-center gap-1">
            Annuler
            {isCashierMode && <Lock className="w-2.5 h-2.5 text-amber-500 shrink-0" />}
          </span>
          <span className={`text-[9px] ${isRoyal ? 'text-[#64748B]' : 'text-blue-200/75'}`}>
            Vider
          </span>
        </button>
      </div>

      {/* Bottom quick switch buttons: Stock + Cahier de Dettes */}
      <div className="pt-1 flex gap-2">
        {onOpenInventory && (
          <button
            id="btn-switch-stock-inventory"
            type="button"
            onClick={onOpenInventory}
            className={`flex-1 py-1.5 px-2.5 rounded-xl border flex items-center justify-center gap-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
              isRoyal
                ? 'bg-[#1D4ED8] hover:bg-[#1E40AF] border-[#1D4ED8] text-white shadow-xs'
                : 'bg-[#112347] hover:bg-[#172E5C] border-blue-400/40 text-blue-100 hover:text-white'
            }`}
          >
            <Boxes className={`w-3.5 h-3.5 ${isRoyal ? 'text-white' : 'text-blue-300'}`} />
            <span>Stock</span>
          </button>
        )}

        <button
          id="btn-switch-cahier-dettes"
          type="button"
          onClick={onOpenDebtBook}
          className={`flex-1 py-1.5 px-2.5 rounded-xl border flex items-center justify-center gap-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
            isRoyal
              ? 'bg-[#1D4ED8] hover:bg-[#1E40AF] border-[#1D4ED8] text-white shadow-xs'
              : 'bg-[#112347] hover:bg-[#172E5C] border-blue-400/40 text-amber-200 hover:text-white'
          }`}
        >
          <BookOpen className={`w-3.5 h-3.5 ${isRoyal ? 'text-white' : 'text-amber-300'}`} />
          <span>Cahier Dettes</span>
        </button>
      </div>
    </div>
  );
};

export default parseAndMatchInventory;
