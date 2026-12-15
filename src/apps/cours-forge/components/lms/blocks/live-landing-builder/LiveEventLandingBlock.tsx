import React, { useState, useEffect } from "react";
import {
  Calendar,
  Clock,
  Video,
  Users,
  Play,
  Bell,
  CalendarPlus,
  FileText,
  Download,
  Radio,
  CheckCircle2,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { LiveBlockData, CHANNEL_META, THEME_PRESETS } from "./types";

export const LiveEventLandingBlock: React.FC<{
  data: LiveBlockData;
  onBook?: (slot?: { date: string; time: string }) => void;
  onJoin?: () => void;
}> = ({ data, onBook, onJoin }) => {
  const theme = data.theme || THEME_PRESETS.royal_blue.config;
  const [isBooked, setIsBooked] = useState(false);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const computeTimeLeft = () => {
    const diff = new Date(data.startDateIso).getTime() - Date.now();
    if (!Number.isFinite(diff) || diff <= 0) return { d: 0, h: 0, m: 0, s: 0 };
    return {
      d: Math.floor(diff / (1000 * 60 * 60 * 24)),
      h: Math.floor((diff / (1000 * 60 * 60)) % 24),
      m: Math.floor((diff / (1000 * 60)) % 60),
      s: Math.floor((diff / 1000) % 60),
    };
  };
  const [timeLeft, setTimeLeft] = useState(computeTimeLeft);

  const channelInfo = CHANNEL_META[data.channel];
  const isCoaching = data.channel === "coaching_1to1";
  const isAnimated = theme.animationStyle !== "none";
  const isDynamic = theme.animationStyle === "dynamic";

  useEffect(() => {
    if (data.status !== "upcoming") return;
    setTimeLeft(computeTimeLeft());
    const timer = setInterval(() => {
      setTimeLeft(computeTimeLeft());
    }, 1000);
    return () => clearInterval(timer);
  }, [data.startDateIso, data.status]);

  const formattedDate = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(data.startDateIso));

  const handlePrimaryAction = () => {
    if (data.status === "live" || data.status === "replay") {
      onJoin?.();
      return;
    }
    if (isCoaching) {
      if (!selectedTime || !data.coachingSlots) return;
      setIsBooked(true);
      onBook?.({
        date: data.coachingSlots[selectedDayIdx].dateLabel,
        time: selectedTime,
      });
    } else {
      setIsBooked(true);
      onBook?.();
    }
  };

  const primaryCtaLabel = () => {
    if (data.status === "live") return "Rejoindre le Live maintenant";
    if (data.status === "replay") return "Regarder le Replay";
    if (isBooked) return "Place reservee";
    if (isCoaching) return selectedTime ? `Confirmer (${selectedTime})` : "Choisir un creneau";
    return "Reserver ma place";
  };

  const primaryGradient = `linear-gradient(${theme.gradientAngle}deg, ${theme.primaryColor}, ${theme.secondaryColor})`;
  const titleGradientStyle: React.CSSProperties = theme.enableTitleGradient
    ? {
        backgroundImage: `linear-gradient(90deg, #FFFFFF 0%, ${theme.accentColor} 55%, #FFFFFF 100%)`,
        backgroundSize: isDynamic ? "200% auto" : "100% auto",
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
      }
    : { color: "#FFFFFF" };

  return (
    <div
      className="min-h-screen text-slate-900 pb-24 lg:pb-12 transition-colors duration-300"
      style={{
        backgroundColor: theme.backgroundColor,
        backgroundImage: `radial-gradient(ellipse at top, ${theme.secondaryColor}1A, transparent 58%)`,
      }}
    >
      {/* Animations CSS autonomes */}
      <style>{`
        @keyframes liveFadeUp {
          from { opacity: 0; transform: translateY(18px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes liveGradientShift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes liveFloatSlow {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-4px); }
        }
        .live-anim-fade { animation: liveFadeUp 0.65s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .live-anim-delay-1 { animation-delay: 0.12s; }
        .live-anim-delay-2 { animation-delay: 0.24s; }
        .live-anim-gradient { animation: liveGradientShift 5s ease infinite; }
        .live-anim-float { animation: liveFloatSlow 3.6s ease-in-out infinite; }
      `}</style>

      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6 lg:space-y-8">
        {/* ================= HERO BANNER ================= */}
        <section
          className={`group relative overflow-hidden rounded-2xl sm:rounded-3xl border border-white/80 ${
            isAnimated ? "live-anim-fade" : ""
          }`}
          style={{
            backgroundColor: theme.primaryColor,
            boxShadow: `0 22px 50px -15px ${theme.primaryColor}45`,
          }}
        >
          <div className="relative aspect-[16/9] sm:aspect-auto sm:h-[400px] w-full overflow-hidden">
            <img
              src={data.bannerUrl}
              alt={data.title}
              className={`h-full w-full object-cover opacity-90 transition-transform duration-700 ease-out ${
                theme.enableImageHoverZoom ? "group-hover:scale-105" : ""
              }`}
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to top, ${theme.primaryColor}F2 8%, ${theme.primaryColor}88 48%, transparent 100%)`,
              }}
            />

            {/* Badges flottants */}
            <div className="absolute top-4 left-4 sm:top-6 sm:left-6 flex flex-wrap items-center gap-2.5">
              {data.status === "live" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3.5 py-1 text-xs font-semibold text-white shadow-lg">
                  <span className="h-2 w-2 rounded-full bg-white animate-ping" />
                  EN DIRECT
                </span>
              )}
              {data.status === "upcoming" && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur-md px-3.5 py-1 text-xs font-bold shadow-md border border-white ${
                    isDynamic ? "live-anim-float" : ""
                  }`}
                  style={{ color: theme.primaryColor }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  A VENIR
                </span>
              )}
              {data.status === "replay" && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full backdrop-blur-md px-3.5 py-1 text-xs font-semibold text-white border border-white/30"
                  style={{ backgroundColor: `${theme.primaryColor}CC` }}
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  REPLAY DISPONIBLE
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 backdrop-blur-md px-3.5 py-1 text-xs font-medium text-white border border-white/20">
                <Radio className="h-3.5 w-3.5" style={{ color: theme.accentColor }} />
                {channelInfo.label}
              </span>
            </div>

            {/* Titre Hero avec degrade anime (Desktop) */}
            <div className="hidden sm:block absolute bottom-7 left-7 right-7 max-w-3xl">
              <h1
                className={`text-3xl lg:text-4xl font-extrabold tracking-tight drop-shadow-sm ${
                  isDynamic && theme.enableTitleGradient ? "live-anim-gradient" : ""
                }`}
                style={titleGradientStyle}
              >
                {data.title}
              </h1>
              <p className="mt-2.5 text-base text-white/90 line-clamp-2">{data.subtitle}</p>
            </div>
          </div>
        </section>

        {/* Titre & Intervenant (Mobile) */}
        <div className={`sm:hidden space-y-3 ${isAnimated ? "live-anim-fade live-anim-delay-1" : ""}`}>
          <h1
            className="text-2xl font-extrabold tracking-tight"
            style={
              theme.enableTitleGradient
                ? {
                    backgroundImage: primaryGradient,
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }
                : { color: theme.primaryColor }
            }
          >
            {data.title}
          </h1>
          <p className="text-sm text-slate-600">{data.subtitle}</p>
          <div className="flex items-center gap-2.5 pt-1">
            <img
              src={data.speaker.avatarUrl}
              alt={data.speaker.name}
              className="h-8 w-8 rounded-full object-cover ring-2"
              style={{ borderColor: theme.secondaryColor }}
            />
            <div className="text-xs">
              <p className="font-semibold text-slate-900">{data.speaker.name}</p>
              <p className="text-slate-500">{data.speaker.role}</p>
            </div>
          </div>
        </div>

        {/* ================= CORPS : GRILLE 65% / 35% ================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* COLONNE GAUCHE */}
          <div
            className={`lg:col-span-8 space-y-6 order-2 lg:order-1 ${
              isAnimated ? "live-anim-fade live-anim-delay-1" : ""
            }`}
          >
            {data.teaserVideoUrl && (
              <div
                className="rounded-2xl backdrop-blur-md p-3 sm:p-4 border border-white transition-all duration-300 hover:-translate-y-0.5"
                style={{
                  backgroundColor: `${theme.cardBgColor}F2`,
                  boxShadow: `0 12px 35px -12px ${theme.primaryColor}22`,
                }}
              >
                <div className="flex items-center justify-between mb-3 px-1">
                  <span
                    className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
                    style={{ color: theme.secondaryColor }}
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Video de presentation
                  </span>
                </div>
                <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-950">
                  <video
                    src={data.teaserVideoUrl}
                    controls
                    poster={data.bannerUrl}
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            )}

            <article
              className="rounded-2xl backdrop-blur-md p-6 sm:p-8 border border-white"
              style={{
                backgroundColor: `${theme.cardBgColor}F7`,
                boxShadow: `0 12px 35px -12px ${theme.primaryColor}1A`,
              }}
            >
              <h2
                className="text-lg font-extrabold mb-4 pb-3 border-b border-slate-100"
                style={{ color: theme.primaryColor }}
              >
                A propos de cette session
              </h2>
              <div
                className="prose prose-slate max-w-none"
                dangerouslySetInnerHTML={{ __html: data.richTextHtml }}
              />
            </article>

            {/* Carte Intervenant (Desktop) */}
            <div
              className="hidden sm:flex items-center gap-4 rounded-2xl p-5 border border-white transition-all duration-300 hover:-translate-y-0.5"
              style={{
                backgroundColor: theme.cardBgColor,
                boxShadow: `0 10px 30px -12px ${theme.primaryColor}1C`,
              }}
            >
              <img
                src={data.speaker.avatarUrl}
                alt={data.speaker.name}
                className="h-16 w-16 rounded-full object-cover ring-4 ring-white shadow-md"
              />
              <div>
                <p
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: theme.secondaryColor }}
                >
                  Anime par
                </p>
                <h3 className="text-base font-bold" style={{ color: theme.primaryColor }}>
                  {data.speaker.name}
                </h3>
                <p className="text-xs font-medium text-slate-500">{data.speaker.role}</p>
                <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">{data.speaker.bio}</p>
              </div>
            </div>

            {/* Ressources */}
            {data.resources && data.resources.length > 0 && (
              <div
                className="rounded-2xl p-6 border border-white"
                style={{
                  backgroundColor: theme.cardBgColor,
                  boxShadow: `0 10px 30px -12px ${theme.primaryColor}16`,
                }}
              >
                <h3
                  className="text-sm font-bold uppercase tracking-wider mb-3 flex items-center gap-2"
                  style={{ color: theme.primaryColor }}
                >
                  <FileText className="h-4 w-4" style={{ color: theme.secondaryColor }} />
                  Documents & Ressources
                </h3>
                <div className="space-y-2.5">
                  {data.resources.map((res) => (
                    <a
                      key={res.id}
                      href={res.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-xl px-4 py-3 border border-slate-100 hover:border-slate-200 transition"
                      style={{ backgroundColor: theme.backgroundColor }}
                    >
                      <div className="flex items-center gap-3">
                        <FileText className="h-4 w-4" style={{ color: theme.secondaryColor }} />
                        <div>
                          <p className="text-sm font-semibold text-slate-800">{res.label}</p>
                          <p className="text-xs text-slate-500">{res.size}</p>
                        </div>
                      </div>
                      <Download className="h-4 w-4" style={{ color: theme.secondaryColor }} />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* COLONNE DROITE : CARTE BOOKING STICKY */}
          <aside
            className={`lg:col-span-4 lg:sticky lg:top-6 order-1 lg:order-2 ${
              isAnimated ? "live-anim-fade live-anim-delay-2" : ""
            }`}
          >
            <div
              className="relative overflow-hidden rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-white ring-1 ring-black/5"
              style={{
                backgroundColor: theme.cardBgColor,
                boxShadow: `0 20px 50px -15px ${theme.primaryColor}30`,
              }}
            >
              {/* Barre superieure degradee */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
                style={{ backgroundImage: primaryGradient }}
              />

              {data.status === "upcoming" && (
                <div className="mb-5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2.5 text-center">
                    Debute dans
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { val: timeLeft.d, unit: "Jours" },
                      { val: timeLeft.h, unit: "Heures" },
                      { val: timeLeft.m, unit: "Min" },
                      { val: timeLeft.s, unit: "Sec" },
                    ].map((item) => (
                      <div
                        key={item.unit}
                        className="rounded-xl py-2.5 text-center border border-slate-100 shadow-sm"
                        style={{ backgroundColor: theme.backgroundColor }}
                      >
                        <div
                          className="text-lg font-extrabold tabular-nums"
                          style={{ color: theme.primaryColor }}
                        >
                          {String(item.val).padStart(2, "0")}
                        </div>
                        <div className="text-[10px] font-medium text-slate-500">{item.unit}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <ul className="space-y-3 text-sm text-slate-700 mb-5">
                <li className="flex items-start gap-3">
                  <Calendar className="h-4 w-4 mt-0.5 shrink-0" style={{ color: theme.secondaryColor }} />
                  <span className="capitalize font-medium">{formattedDate}</span>
                </li>
                <li className="flex items-center gap-3">
                  <Clock className="h-4 w-4 shrink-0" style={{ color: theme.secondaryColor }} />
                  <span>Duree : {data.durationMinutes} minutes</span>
                </li>
                <li className="flex items-center gap-3">
                  <Video className="h-4 w-4 shrink-0" style={{ color: theme.secondaryColor }} />
                  <span>
                    <strong>{channelInfo.label}</strong> - {channelInfo.accessText}
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <Users className="h-4 w-4 shrink-0" style={{ color: theme.secondaryColor }} />
                  <span>
                    {data.registeredCount} inscrit{data.registeredCount > 1 ? "s" : ""}
                    {data.maxSeats ? ` / ${data.maxSeats} places` : ""}
                  </span>
                </li>
              </ul>

              {/* Coaching 1-to-1 */}
              {isCoaching && data.coachingSlots && data.status === "upcoming" && (
                <div className="mb-5 pt-4 border-t border-slate-100 space-y-3">
                  <p
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: theme.primaryColor }}
                  >
                    Choisissez votre creneau
                  </p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {data.coachingSlots.map((slot, idx) => (
                      <button
                        key={slot.dateLabel}
                        type="button"
                        onClick={() => {
                          setSelectedDayIdx(idx);
                          setSelectedTime(null);
                        }}
                        className="shrink-0 rounded-xl px-3 py-2 text-xs font-semibold transition border"
                        style={
                          selectedDayIdx === idx
                            ? {
                                backgroundImage: primaryGradient,
                                color: "#FFFFFF",
                                borderColor: theme.primaryColor,
                              }
                            : {
                                backgroundColor: theme.backgroundColor,
                                color: "#334155",
                                borderColor: "#E2E8F0",
                              }
                        }
                      >
                        {slot.dateLabel}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {data.coachingSlots[selectedDayIdx]?.times.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setSelectedTime(t)}
                        className="min-h-[40px] rounded-xl text-xs font-semibold transition border"
                        style={
                          selectedTime === t
                            ? {
                                backgroundColor: `${theme.secondaryColor}18`,
                                color: theme.primaryColor,
                                borderColor: theme.secondaryColor,
                              }
                            : {
                                backgroundColor: "#FFFFFF",
                                color: "#334155",
                                borderColor: "#E2E8F0",
                              }
                        }
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* CTA Principal */}
              <button
                type="button"
                onClick={handlePrimaryAction}
                disabled={isCoaching && data.status === "upcoming" && !selectedTime}
                className="w-full rounded-xl px-5 py-3.5 text-sm font-bold text-white transition-all duration-300 hover:brightness-110 active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                style={{
                  backgroundImage:
                    isBooked && data.status === "upcoming"
                      ? "linear-gradient(135deg, #059669, #10B981)"
                      : primaryGradient,
                  boxShadow: `0 12px 26px -6px ${theme.secondaryColor}70`,
                }}
              >
                {isBooked && data.status === "upcoming" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <ExternalLink className="h-4 w-4" />
                )}
                {primaryCtaLabel()}
              </button>

              {data.status === "upcoming" && (
                <div className="mt-3.5 space-y-2">
                  <button
                    type="button"
                    className="w-full rounded-xl px-4 py-2.5 text-xs font-semibold border border-slate-200 hover:bg-slate-50 transition flex items-center justify-center gap-2"
                    style={{ color: theme.primaryColor, backgroundColor: theme.cardBgColor }}
                  >
                    <CalendarPlus className="h-4 w-4" />
                    Ajouter a mon agenda (.ics / Google)
                  </button>

                  <label className="flex items-center justify-center gap-2 pt-1 text-xs text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={reminderEnabled}
                      onChange={(e) => setReminderEnabled(e.target.checked)}
                    />
                    <Bell className="h-3.5 w-3.5" style={{ color: theme.secondaryColor }} />
                    Me rappeler 15 min avant le debut
                  </label>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* ================= STICKY BOTTOM BAR (MOBILE) ================= */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur-lg border-t border-slate-200 px-4 py-3 shadow-lg">
        <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
          <div className="min-w-0">
            <p
              className="text-[11px] font-bold uppercase truncate"
              style={{ color: theme.secondaryColor }}
            >
              {data.status === "live" ? "En direct" : channelInfo.label}
            </p>
            <p className="text-xs font-semibold text-slate-800 truncate capitalize">
              {formattedDate}
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="shrink-0 rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-md active:scale-95 transition"
            style={{ backgroundImage: primaryGradient }}
          >
            {data.status === "live"
              ? "Rejoindre"
              : data.status === "replay"
              ? "Replay"
              : isBooked
              ? "Reserve"
              : "Reserver"}
          </button>
        </div>
      </div>
    </div>
  );
};
