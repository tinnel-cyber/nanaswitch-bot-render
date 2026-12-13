import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Gift,
  Lock,
  Menu,
  MessageSquare,
  Play,
  PlayCircle,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  fetchPlrLessonPlayUrl,
  fetchPlrPlayerData,
  issuePlrCertificate,
  markPlrLessonProgress,
  postPlrLessonComment,
  redeemPlrGiftCode,
} from '../plrApi';
import type { PlrCertificate, PlrPlayerLesson, PlrPlayerPayload } from '../types';

export interface PlrCoursePlayerProps {
  courseId: string;
  storeName?: string;
  storeLogoUrl?: string;
  onClose: () => void;
  onRequestPurchase?: (courseId: string) => void;
}

function extractYouTubeId(url: string): string | null {
  const m = String(url || '').match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/
  );
  return m ? m[1] : null;
}

function extractVimeoId(url: string): string | null {
  const m = String(url || '').match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return m ? m[1] : null;
}

function formatUnlockDate(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

/**
 * Espace de Lecture Professionnel (inspiré Tutor LMS Pro + Systeme.io)
 * Palette : Bleu Royal (#1E3A8A / #1D4ED8) & Blanc Cassé (#F8F6F1)
 */
export const PlrCoursePlayer: React.FC<PlrCoursePlayerProps> = ({
  courseId,
  storeName,
  storeLogoUrl,
  onClose,
  onRequestPurchase,
}) => {
  const [data, setData] = useState<PlrPlayerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [openModuleIds, setOpenModuleIds] = useState<Record<string, boolean>>({});
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'resources' | 'comments'>('overview');

  const [playInfo, setPlayInfo] = useState<{
    loading: boolean;
    provider: string;
    playUrl: string | null;
    signed: boolean;
    error?: string;
  }>({ loading: false, provider: 'none', playUrl: null, signed: false });

  const [markingDone, setMarkingDone] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const [giftModalOpen, setGiftModalOpen] = useState(false);
  const [giftCodeInput, setGiftCodeInput] = useState('');
  const [giftStatus, setGiftStatus] = useState<{ loading: boolean; error?: string; ok?: string }>({
    loading: false,
  });

  const [certModalOpen, setCertModalOpen] = useState(false);
  const [certificate, setCertificate] = useState<PlrCertificate | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const loadCourse = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await fetchPlrPlayerData(courseId);
      setData(payload);
      setCertificate(payload.certificate || null);

      const initialOpen: Record<string, boolean> = {};
      let firstUnlocked: string | null = null;
      let firstResume: string | null = null;
      for (const mod of payload.modules || []) {
        initialOpen[mod.id] = true;
        for (const l of mod.lessons || []) {
          if (l.unlocked && !firstUnlocked) firstUnlocked = l.id;
          if (l.unlocked && !l.completed && !firstResume) firstResume = l.id;
        }
      }
      setOpenModuleIds(initialOpen);
      setActiveLessonId((prev) => prev || firstResume || firstUnlocked || payload.modules?.[0]?.lessons?.[0]?.id || null);
    } catch (e: any) {
      setError(e?.message || 'Impossible de charger la formation.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadCourse();
  }, [loadCourse]);

  const flatLessons: PlrPlayerLesson[] = useMemo(() => {
    if (!data?.modules) return [];
    return data.modules.flatMap((m) => m.lessons || []);
  }, [data]);

  const activeLesson = useMemo(
    () => flatLessons.find((l) => l.id === activeLessonId) || null,
    [flatLessons, activeLessonId]
  );

  const activeIndex = useMemo(
    () => (activeLesson ? flatLessons.findIndex((l) => l.id === activeLesson.id) : -1),
    [flatLessons, activeLesson]
  );

  // Charge l'URL signée CloudFront (ou embed) uniquement quand la leçon active change
  useEffect(() => {
    let cancelled = false;
    if (!activeLesson || !activeLesson.unlocked || activeLesson.media_provider === 'none') {
      setPlayInfo({ loading: false, provider: 'none', playUrl: null, signed: false });
      return;
    }

    setPlayInfo({ loading: true, provider: activeLesson.media_provider, playUrl: null, signed: false });
    fetchPlrLessonPlayUrl(activeLesson.id)
      .then((res) => {
        if (cancelled) return;
        setPlayInfo({
          loading: false,
          provider: res.provider,
          playUrl: res.playUrl,
          signed: Boolean(res.signed),
        });
      })
      .catch((e: any) => {
        if (cancelled) return;
        setPlayInfo({
          loading: false,
          provider: activeLesson.media_provider,
          playUrl: null,
          signed: false,
          error: e?.message || 'Vidéo temporairement indisponible.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [activeLesson?.id, activeLesson?.unlocked, activeLesson?.media_provider]);

  // Lazy-load hls.js uniquement si la source est un flux HLS (.m3u8)
  useEffect(() => {
    const url = playInfo.playUrl || '';
    const el = videoRef.current;
    if (!el || !url || !url.includes('.m3u8')) return;

    let hlsInstance: any = null;
    if (el.canPlayType('application/vnd.apple.mpegurl')) {
      el.src = url;
    } else {
      import('hls.js')
        .then(({ default: Hls }) => {
          if (Hls.isSupported() && videoRef.current) {
            hlsInstance = new Hls({ maxBufferLength: 15, enableWorker: true });
            hlsInstance.loadSource(url);
            hlsInstance.attachMedia(videoRef.current);
          }
        })
        .catch(() => {});
    }
    return () => {
      if (hlsInstance) hlsInstance.destroy();
    };
  }, [playInfo.playUrl]);

  const handleToggleComplete = async () => {
    if (!activeLesson || !data?.enrollment?.is_valid || markingDone) return;
    setMarkingDone(true);
    try {
      const nextState = !activeLesson.completed;
      const res = await markPlrLessonProgress(activeLesson.id, nextState);
      if (res?.certificate) {
        setCertificate(res.certificate);
      }
      await loadCourse();
      // Avance automatiquement à la leçon suivante si débloquée
      if (nextState && activeIndex >= 0 && activeIndex < flatLessons.length - 1) {
        const nextLesson = flatLessons[activeIndex + 1];
        if (nextLesson?.unlocked) setActiveLessonId(nextLesson.id);
      }
    } catch {
      // ignore
    } finally {
      setMarkingDone(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLesson || !commentText.trim() || postingComment) return;
    setPostingComment(true);
    try {
      const res = await postPlrLessonComment(activeLesson.id, commentText.trim());
      if (res?.comment && data) {
        setData({ ...data, comments: [res.comment, ...(data.comments || [])] });
        setCommentText('');
      }
    } catch {
      // ignore
    } finally {
      setPostingComment(false);
    }
  };

  const handleRedeemGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!giftCodeInput.trim()) return;
    setGiftStatus({ loading: true });
    try {
      await redeemPlrGiftCode(giftCodeInput.trim());
      setGiftStatus({ loading: false, ok: 'Accès cadeau activé avec succès !' });
      setGiftCodeInput('');
      setTimeout(() => {
        setGiftModalOpen(false);
        loadCourse();
      }, 900);
    } catch (err: any) {
      setGiftStatus({ loading: false, error: err?.message || 'Code cadeau invalide.' });
    }
  };

  const handleOpenCertificate = async () => {
    if (certificate) {
      setCertModalOpen(true);
      return;
    }
    try {
      const res = await issuePlrCertificate(courseId);
      if (res?.certificate_number) {
        setCertificate(res);
        setCertModalOpen(true);
      }
    } catch {
      // ignore
    }
  };

  const lessonComments = useMemo(
    () => (data?.comments || []).filter((c) => !activeLesson || c.lesson_id === activeLesson.id),
    [data?.comments, activeLesson?.id]
  );

  const logo = data?.course?.logo_url || storeLogoUrl;
  const brandTitle = storeName || 'Espace Formation';
  const progressPct = data?.progress?.percent || 0;

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F8F6F1] text-[#1E3A8A]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#1D4ED8]/20 border-t-[#1D4ED8]" />
        <p className="mt-4 text-sm font-medium tracking-wide">Chargement de votre espace de lecture...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F8F6F1] p-6 text-center">
        <div className="max-w-md rounded-2xl border border-[#E5E0D5] bg-white p-8 shadow-sm">
          <p className="text-base font-semibold text-[#0F172A]">{error || 'Formation indisponible'}</p>
          <button
            onClick={onClose}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A]"
          >
            <ArrowLeft className="h-4 w-4" /> Retour à la boutique
          </button>
        </div>
      </div>
    );
  }

  const renderVideoStage = () => {
    if (!activeLesson) {
      return (
        <div className="flex aspect-video items-center justify-center rounded-2xl border border-[#E5E0D5] bg-white text-[#64748B]">
          Sélectionnez une leçon dans le programme.
        </div>
      );
    }

    if (!activeLesson.unlocked) {
      const isDripLocked = Boolean(data.enrollment?.is_valid && activeLesson.unlock_at);
      return (
        <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-[#1E3A8A]/15 bg-gradient-to-br from-[#1E3A8A] to-[#1D4ED8] p-6 text-center text-white shadow-md">
          {isDripLocked ? (
            <>
              <Clock className="mb-3 h-10 w-10 text-[#F8F6F1]" />
              <h3 className="text-lg font-bold">Leçon programmée (Goutte-à-goutte)</h3>
              <p className="mt-1 max-w-md text-sm text-white/85">
                Cette leçon sera automatiquement débloquée le{' '}
                <span className="font-semibold text-white">{formatUnlockDate(activeLesson.unlock_at)}</span>.
              </p>
            </>
          ) : (
            <>
              <Lock className="mb-3 h-10 w-10 text-[#F8F6F1]" />
              <h3 className="text-lg font-bold">Contenu réservé aux membres</h3>
              <p className="mt-1 max-w-md text-sm text-white/85">
                Débloquez l&apos;intégralité des modules, vidéos, ressources PDF et le certificat de réussite.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {onRequestPurchase && (
                  <button
                    onClick={() => onRequestPurchase(courseId)}
                    className="rounded-xl bg-[#F8F6F1] px-5 py-2.5 text-sm font-bold text-[#1E3A8A] shadow hover:bg-white"
                  >
                    Accéder à la formation
                  </button>
                )}
                <button
                  onClick={() => setGiftModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/40 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
                >
                  <Gift className="h-4 w-4" /> J&apos;ai un code cadeau
                </button>
              </div>
            </>
          )}
        </div>
      );
    }

    if (activeLesson.media_provider === 'none') {
      return null;
    }

    if (playInfo.loading) {
      return (
        <div className="flex aspect-video items-center justify-center rounded-2xl bg-[#0F172A] text-white/80">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-white/20 border-t-white" />
        </div>
      );
    }

    if (playInfo.error || !playInfo.playUrl) {
      return (
        <div className="flex aspect-video items-center justify-center rounded-2xl bg-[#0F172A] p-6 text-center text-sm text-white/80">
          {playInfo.error || 'Aucune vidéo associée à cette leçon.'}
        </div>
      );
    }

    const ytId = playInfo.provider === 'youtube' ? extractYouTubeId(playInfo.playUrl) : null;
    if (ytId) {
      return (
        <div className="overflow-hidden rounded-2xl border border-[#E5E0D5] bg-black shadow-md aspect-video">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1`}
            title={activeLesson.title}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }

    const vimeoId = playInfo.provider === 'vimeo' ? extractVimeoId(playInfo.playUrl) : null;
    if (vimeoId) {
      return (
        <div className="overflow-hidden rounded-2xl border border-[#E5E0D5] bg-black shadow-md aspect-video">
          <iframe
            src={`https://player.vimeo.com/video/${vimeoId}`}
            title={activeLesson.title}
            className="h-full w-full"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }

    const isHls = playInfo.playUrl.includes('.m3u8');
    return (
      <div className="relative overflow-hidden rounded-2xl border border-[#E5E0D5] bg-black shadow-md aspect-video">
        <video
          ref={videoRef}
          src={isHls ? undefined : playInfo.playUrl}
          controls
          controlsList="nodownload"
          playsInline
          preload="metadata"
          className="h-full w-full"
        />
        {playInfo.signed && (
          <div className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#1E3A8A]/85 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
            <ShieldCheck className="h-3.5 w-3.5" /> Flux sécurisé
          </div>
        )}
      </div>
    );
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-white">
      <div className="border-b border-[#E5E0D5] px-5 py-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">Programme du cours</p>
        <div className="mt-2 flex items-center justify-between text-xs text-[#475569]">
          <span>
            {data.progress.completed} / {data.progress.total} leçons terminées
          </span>
          <span className="font-bold text-[#1E3A8A]">{progressPct}%</span>
        </div>
        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E5E0D5]">
          <div
            className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {data.modules.map((mod, mIdx) => {
          const isOpen = openModuleIds[mod.id] !== false;
          const modDone = mod.lessons.filter((l) => l.completed).length;
          return (
            <div key={mod.id} className="overflow-hidden rounded-xl border border-[#E5E0D5] bg-[#FAF8F4]">
              <button
                type="button"
                onClick={() => setOpenModuleIds((prev) => ({ ...prev, [mod.id]: !isOpen }))}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left hover:bg-[#F1EDE4]"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#1D4ED8]">
                    Module {mIdx + 1}
                  </p>
                  <p className="truncate text-sm font-bold text-[#0F172A]">{mod.title}</p>
                  <p className="text-[11px] text-[#64748B]">
                    {modDone}/{mod.lessons.length} terminées
                  </p>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#475569] transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {isOpen && (
                <div className="divide-y divide-[#E5E0D5]/70 border-t border-[#E5E0D5] bg-white">
                  {mod.lessons.map((lesson) => {
                    const isActive = lesson.id === activeLessonId;
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => {
                          setActiveLessonId(lesson.id);
                          setMobileDrawerOpen(false);
                        }}
                        className={`flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition ${
                          isActive
                            ? 'bg-[#1D4ED8]/10 border-l-4 border-[#1D4ED8]'
                            : 'hover:bg-[#F8F6F1]'
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">
                          {lesson.completed ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          ) : !lesson.unlocked ? (
                            lesson.unlock_at ? (
                              <Clock className="h-4 w-4 text-amber-600" />
                            ) : (
                              <Lock className="h-4 w-4 text-[#94A3B8]" />
                            )
                          ) : isActive ? (
                            <PlayCircle className="h-4 w-4 text-[#1D4ED8]" />
                          ) : (
                            <Play className="h-4 w-4 text-[#64748B]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs font-medium leading-snug ${
                              isActive ? 'font-bold text-[#1E3A8A]' : 'text-[#1E293B]'
                            }`}
                          >
                            {lesson.title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            {lesson.is_free_preview && (
                              <span className="rounded bg-[#1D4ED8]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                                Aperçu gratuit
                              </span>
                            )}
                            {!lesson.unlocked && lesson.unlock_at && (
                              <span className="text-[10px] text-amber-700">
                                Dispo le {formatUnlockDate(lesson.unlock_at)}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {data.course.certificate_enabled && (
        <div className="border-t border-[#E5E0D5] bg-[#FAF8F4] p-4">
          <button
            type="button"
            disabled={progressPct < 100 && !certificate}
            onClick={handleOpenCertificate}
            className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
              progressPct >= 100 || certificate
                ? 'bg-[#1E3A8A] text-white shadow hover:bg-[#1D4ED8]'
                : 'cursor-not-allowed bg-[#E5E0D5] text-[#64748B]'
            }`}
          >
            <Award className="h-4 w-4" />
            {certificate ? 'Voir mon certificat' : progressPct >= 100 ? 'Obtenir mon certificat' : 'Certificat débloqué à 100%'}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#F8F6F1] text-[#0F172A]">
      {/* Barre supérieure Royal Blue */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 bg-[#1E3A8A] px-4 text-white shadow-sm lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Boutique</span>
          </button>

          {logo && (
            <img
              src={logo}
              alt={brandTitle}
              className="h-8 w-8 rounded-lg bg-white object-contain p-0.5"
            />
          )}
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-white/75">{brandTitle}</p>
            <h1 className="truncate text-sm font-bold sm:text-base">{data.course.title}</h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold sm:flex">
            <span>Progression</span>
            <span className="rounded-full bg-[#F8F6F1] px-2 py-0.5 text-[#1E3A8A]">{progressPct}%</span>
          </div>

          {!data.enrollment?.is_valid && !data.is_manager && (
            <button
              type="button"
              onClick={() => setGiftModalOpen(true)}
              className="hidden items-center gap-1.5 rounded-lg border border-white/30 px-3 py-1.5 text-xs font-semibold hover:bg-white/10 sm:inline-flex"
            >
              <Gift className="h-3.5 w-3.5" /> Code cadeau
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-2 text-xs font-semibold lg:hidden"
          >
            <Menu className="h-4 w-4" /> Programme
          </button>
        </div>
      </header>

      {/* Corps : Sidebar fixe desktop + Zone d'apprentissage blanc cassé */}
      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-80 shrink-0 border-r border-[#E5E0D5] lg:block">
          {renderSidebarContent()}
        </aside>

        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-10">
          <div className="mx-auto max-w-4xl space-y-5">
            {renderVideoStage()}

            {/* Titre & Barre d'actions Précédent / Terminer / Suivant */}
            {activeLesson && (
              <div className="rounded-2xl border border-[#E5E0D5] bg-white p-5 shadow-xs">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-[#0F172A] sm:text-xl">{activeLesson.title}</h2>
                    {activeLesson.completed && (
                      <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Leçon terminée
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={activeIndex <= 0}
                      onClick={() => activeIndex > 0 && setActiveLessonId(flatLessons[activeIndex - 1].id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F1EDE4] disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" /> Précédent
                    </button>

                    {data.enrollment?.is_valid && activeLesson.unlocked && (
                      <button
                        type="button"
                        disabled={markingDone}
                        onClick={handleToggleComplete}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs transition ${
                          activeLesson.completed
                            ? 'bg-emerald-600 hover:bg-emerald-700'
                            : 'bg-[#1D4ED8] hover:bg-[#1E3A8A]'
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {activeLesson.completed ? 'Terminée' : 'Marquer comme terminée'}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={activeIndex < 0 || activeIndex >= flatLessons.length - 1}
                      onClick={() =>
                        activeIndex >= 0 &&
                        activeIndex < flatLessons.length - 1 &&
                        setActiveLessonId(flatLessons[activeIndex + 1].id)
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F1EDE4] disabled:opacity-40"
                    >
                      Suivant <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Onglets Tutor LMS Pro : Aperçu / Ressources / Commentaires */}
                <div className="mt-5 flex gap-5 border-b border-[#E5E0D5]">
                  {[
                    { id: 'overview', label: 'Contenu & Notes', icon: BookOpen },
                    {
                      id: 'resources',
                      label: `Ressources (${activeLesson.attachments?.length || 0})`,
                      icon: FileText,
                    },
                    {
                      id: 'comments',
                      label: `Commentaires (${lessonComments.length})`,
                      icon: MessageSquare,
                    },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id as any)}
                        className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-xs font-bold transition sm:text-sm ${
                          active
                            ? 'border-[#1D4ED8] text-[#1D4ED8]'
                            : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        <Icon className="h-4 w-4" /> {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Contenu d'onglet */}
                <div className="pt-5">
                  {activeTab === 'overview' && (
                    <div className="space-y-4 text-sm leading-relaxed text-[#334155]">
                      {activeLesson.content_blocks && activeLesson.content_blocks.length > 0 ? (
                        activeLesson.content_blocks.map((block, idx) => {
                          if (block.type === 'heading') {
                            return (
                              <h3 key={idx} className="text-base font-bold text-[#1E3A8A]">
                                {block.text}
                              </h3>
                            );
                          }
                          if (block.type === 'image' && block.url) {
                            return (
                              <figure key={idx} className="overflow-hidden rounded-xl border border-[#E5E0D5]">
                                <img src={block.url} alt={block.caption || ''} className="w-full object-cover" />
                                {block.caption && (
                                  <figcaption className="bg-[#FAF8F4] px-3 py-2 text-xs text-[#64748B]">
                                    {block.caption}
                                  </figcaption>
                                )}
                              </figure>
                            );
                          }
                          if (block.type === 'callout') {
                            return (
                              <div
                                key={idx}
                                className="rounded-xl border-l-4 border-[#1D4ED8] bg-[#1D4ED8]/5 p-4 text-sm text-[#1E3A8A]"
                              >
                                {block.text}
                              </div>
                            );
                          }
                          if (block.type === 'list' && Array.isArray(block.items)) {
                            return (
                              <ul key={idx} className="list-disc space-y-1 pl-5">
                                {block.items.map((item, i) => (
                                  <li key={i}>{item}</li>
                                ))}
                              </ul>
                            );
                          }
                          return (
                            <p key={idx} className="whitespace-pre-line">
                              {block.text}
                            </p>
                          );
                        })
                      ) : (
                        <p className="text-[#64748B]">
                          {data.course.description || 'Suivez la vidéo ci-dessus puis cliquez sur « Marquer comme terminée ».'}
                        </p>
                      )}
                    </div>
                  )}

                  {activeTab === 'resources' && (
                    <div className="space-y-2.5">
                      {activeLesson.attachments && activeLesson.attachments.length > 0 ? (
                        activeLesson.attachments.map((att, idx) => (
                          <a
                            key={idx}
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] px-4 py-3 hover:border-[#1D4ED8]"
                          >
                            <div className="flex items-center gap-3">
                              <FileText className="h-5 w-5 text-[#1D4ED8]" />
                              <div>
                                <p className="text-sm font-semibold text-[#0F172A]">{att.title}</p>
                                {att.size && <p className="text-xs text-[#64748B]">{att.size}</p>}
                              </div>
                            </div>
                            <Download className="h-4 w-4 text-[#1D4ED8]" />
                          </a>
                        ))
                      ) : (
                        <p className="text-sm text-[#64748B]">Aucune pièce jointe pour cette leçon.</p>
                      )}
                    </div>
                  )}

                  {activeTab === 'comments' && (
                    <div className="space-y-4">
                      {(data.enrollment?.is_valid || data.is_manager) && (
                        <form onSubmit={handlePostComment} className="flex gap-2">
                          <input
                            type="text"
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder="Poser une question ou partager une remarque..."
                            className="flex-1 rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={postingComment || !commentText.trim()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-50"
                          >
                            <Send className="h-3.5 w-3.5" /> Envoyer
                          </button>
                        </form>
                      )}

                      <div className="space-y-3">
                        {lessonComments.length === 0 ? (
                          <p className="text-sm text-[#64748B]">Aucun commentaire pour le moment.</p>
                        ) : (
                          lessonComments.map((c) => (
                            <div key={c.id} className="rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] p-3.5">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold text-[#0F172A]">{c.author_name}</span>
                                  {c.author_role === 'instructor' && (
                                    <span className="rounded bg-[#1D4ED8] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                      Formateur
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] text-[#64748B]">
                                  {new Date(c.created_at).toLocaleDateString('fr-FR')}
                                </span>
                              </div>
                              <p className="mt-1.5 text-sm text-[#334155]">{c.body}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Tiroir mobile du programme */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-80 max-w-[85vw] shadow-xl">{renderSidebarContent()}</div>
          <button
            type="button"
            aria-label="Fermer"
            onClick={() => setMobileDrawerOpen(false)}
            className="flex-1 bg-black/40"
          />
        </div>
      )}

      {/* Modal Code Cadeau */}
      {giftModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-bold text-[#1E3A8A]">
                <Gift className="h-5 w-5" /> Activer un cours cadeau
              </h3>
              <button onClick={() => setGiftModalOpen(false)} className="text-[#64748B] hover:text-[#0F172A]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRedeemGift} className="mt-4 space-y-3">
              <input
                type="text"
                value={giftCodeInput}
                onChange={(e) => setGiftCodeInput(e.target.value.toUpperCase())}
                placeholder="Ex: GIFT-A1B2C3D4"
                className="w-full rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] px-4 py-3 text-sm font-mono uppercase focus:border-[#1D4ED8] focus:outline-none"
              />
              {giftStatus.error && <p className="text-xs font-medium text-red-600">{giftStatus.error}</p>}
              {giftStatus.ok && <p className="text-xs font-medium text-emerald-700">{giftStatus.ok}</p>}
              <button
                type="submit"
                disabled={giftStatus.loading || !giftCodeInput.trim()}
                className="w-full rounded-xl bg-[#1D4ED8] py-2.5 text-sm font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-50"
              >
                {giftStatus.loading ? 'Activation...' : 'Débloquer mon accès cadeau'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Certificat vérifiable */}
      {certModalOpen && certificate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-xl rounded-2xl border-4 border-[#1E3A8A] bg-[#FAF8F4] p-8 text-center shadow-2xl">
            <div className="flex justify-end">
              <button onClick={() => setCertModalOpen(false)} className="text-[#64748B] hover:text-[#0F172A]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <Award className="mx-auto h-14 w-14 text-[#1D4ED8]" />
            <p className="mt-3 text-xs font-bold uppercase tracking-[0.2em] text-[#1D4ED8]">
              Certificat de Réussite
            </p>
            <h3 className="mt-2 text-2xl font-extrabold text-[#1E3A8A]">{certificate.student_name}</h3>
            <p className="mt-2 text-sm text-[#475569]">a complété avec succès la formation</p>
            <p className="mt-1 text-lg font-bold text-[#0F172A]">{certificate.course_title}</p>
            {certificate.store_name && (
              <p className="mt-1 text-xs font-medium text-[#64748B]">Délivré par {certificate.store_name}</p>
            )}
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#1E3A8A]/20 bg-white px-4 py-1.5 text-xs font-mono font-semibold text-[#1E3A8A]">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              N° {certificate.certificate_number}
            </div>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1E3A8A]"
              >
                Imprimer / Enregistrer en PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlrCoursePlayer;
