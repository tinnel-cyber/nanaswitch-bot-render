import React, { useState } from "react";
import {
  Save,
  Eye,
  Image as ImageIcon,
  Calendar,
  Radio,
  Plus,
  Trash2,
  Bold,
  Italic,
  List,
  Link as LinkIcon,
  Sparkles,
  Settings2,
  Palette,
  Wand2,
} from "lucide-react";
import {
  LiveBlockData,
  LiveChannel,
  LiveStatus,
  AnimationStyle,
  THEME_PRESETS,
} from "./types";

interface LiveEventEditorFormProps {
  initialData?: Partial<LiveBlockData>;
  onSave: (data: LiveBlockData) => void;
  onPreview?: (data: LiveBlockData) => void;
}

const CHANNELS: { id: LiveChannel; label: string; desc: string }[] = [
  { id: "nana_live", label: "Nana Live", desc: "Salle native integree" },
  { id: "youtube_live", label: "YouTube Live", desc: "Flux & chat YouTube" },
  { id: "jitsi", label: "Jitsi Meet", desc: "Visio integree directe" },
  { id: "zoom", label: "Zoom", desc: "Lien de reunion Zoom" },
  { id: "google_meet", label: "Google Meet", desc: "Lien Meet direct" },
  { id: "google_classroom", label: "Google Classroom", desc: "Session Classroom" },
  { id: "coaching_1to1", label: "Coaching 1-to-1", desc: "Reservation par creneau" },
  { id: "multistreaming", label: "Multistreaming", desc: "RTMP multi-plateformes" },
];

export const LiveEventEditorForm: React.FC<LiveEventEditorFormProps> = ({
  initialData,
  onSave,
  onPreview,
}) => {
  const [form, setForm] = useState<LiveBlockData>({
    id: initialData?.id || `live_${Date.now()}`,
    title: initialData?.title || "",
    subtitle: initialData?.subtitle || "",
    bannerUrl: initialData?.bannerUrl || "",
    teaserVideoUrl: initialData?.teaserVideoUrl || "",
    richTextHtml: initialData?.richTextHtml || "",
    channel: initialData?.channel || "nana_live",
    status: initialData?.status || "upcoming",
    startDateIso: initialData?.startDateIso || new Date().toISOString().slice(0, 16),
    durationMinutes: initialData?.durationMinutes || 60,
    registeredCount: initialData?.registeredCount || 0,
    maxSeats: initialData?.maxSeats,
    joinUrl: initialData?.joinUrl || "",
    replayUrl: initialData?.replayUrl || "",
    theme: initialData?.theme || THEME_PRESETS.royal_blue.config,
    speaker: initialData?.speaker || {
      name: "",
      role: "",
      avatarUrl: "",
      bio: "",
    },
    resources: initialData?.resources || [],
    coachingSlots: initialData?.coachingSlots || [
      { dateLabel: "Lun. 18 Dec", times: ["09:00", "11:00", "15:00"] },
    ],
  });

  const [rtmpKey, setRtmpKey] = useState("");
  const [roomPassword, setRoomPassword] = useState("");
  const [newResourceLabel, setNewResourceLabel] = useState("");
  const [newResourceUrl, setNewResourceUrl] = useState("");
  const [newSlotDate, setNewSlotDate] = useState("");
  const [newSlotTimes, setNewSlotTimes] = useState("09:00, 14:00, 16:30");

  const updateField = <K extends keyof LiveBlockData>(key: K, value: LiveBlockData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateTheme = <K extends keyof LiveBlockData["theme"]>(
    key: K,
    value: LiveBlockData["theme"][K]
  ) => {
    setForm((prev) => ({
      ...prev,
      theme: { ...prev.theme, presetId: "custom", [key]: value },
    }));
  };

  const insertTag = (tag: "b" | "i" | "ul" | "a") => {
    const snippets = {
      b: "<strong>Texte en gras</strong>",
      i: "<em>Texte en italique</em>",
      ul: "\n<ul>\n  <li>Point cle 1</li>\n  <li>Point cle 2</li>\n</ul>",
      a: '<a href="https://">Lien utile</a>',
    };
    updateField("richTextHtml", `${form.richTextHtml} ${snippets[tag]}`);
  };

  const addResource = () => {
    if (!newResourceLabel.trim() || !newResourceUrl.trim()) return;
    updateField("resources", [
      ...(form.resources || []),
      { id: `res_${Date.now()}`, label: newResourceLabel.trim(), size: "PDF / Lien", url: newResourceUrl.trim() },
    ]);
    setNewResourceLabel("");
    setNewResourceUrl("");
  };

  const addCoachingDay = () => {
    if (!newSlotDate.trim()) return;
    const times = newSlotTimes.split(",").map((t) => t.trim()).filter(Boolean);
    updateField("coachingSlots", [
      ...(form.coachingSlots || []),
      { dateLabel: newSlotDate.trim(), times },
    ]);
    setNewSlotDate("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
  };

  const inputClass =
    "w-full rounded-xl bg-[#F7F8FC] border border-blue-100 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none transition";

  const cardClass =
    "rounded-2xl bg-white/95 backdrop-blur-md p-5 sm:p-6 border border-white shadow-[0_12px_35px_-12px_rgba(29,78,216,0.10)] ring-1 ring-blue-900/5 space-y-4";

  return (
    <form
      onSubmit={handleSubmit}
      className="min-h-screen bg-[#F7F8FC] text-slate-900 pb-24"
    >
      {/* BARRE SUPERIEURE STICKY */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-lg border-b border-blue-100/80 px-4 sm:px-6 py-3.5 shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Constructeur de cours - Bloc Live
            </p>
            <h1 className="text-base sm:text-lg font-extrabold text-[#0F2460]">
              Configurer l&apos;evenement & le design
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {onPreview && (
              <button
                type="button"
                onClick={() => onPreview(form)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-blue-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#1E40AF] border border-blue-200 transition"
              >
                <Eye className="h-4 w-4" />
                <span className="hidden sm:inline">Apercu</span>
              </button>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] hover:brightness-110 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-md transition"
            >
              <Save className="h-4 w-4" />
              Enregistrer
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* 1. PERSONNALISATION DU THEME, DEGRADES & ANIMATIONS */}
        <section className={cardClass}>
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F2460] flex items-center gap-2">
            <Palette className="h-4 w-4 text-[#1D4ED8]" />
            1. Theme, Couleurs, Degrades & Animations
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {Object.values(THEME_PRESETS).map((preset) => {
              const active = form.theme.presetId === preset.config.presetId;
              return (
                <button
                  key={preset.config.presetId}
                  type="button"
                  onClick={() => updateField("theme", preset.config)}
                  className={`rounded-xl p-3 text-left border transition ${
                    active
                      ? "border-[#1D4ED8] ring-2 ring-[#2563EB]/25 bg-blue-50/40"
                      : "border-slate-200 bg-[#F7F8FC] hover:bg-white"
                  }`}
                >
                  <div
                    className="h-6 w-full rounded-lg mb-2 shadow-inner"
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${preset.config.primaryColor}, ${preset.config.secondaryColor})`,
                    }}
                  />
                  <p className="text-xs font-bold text-slate-800 truncate">{preset.name}</p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {[
              { key: "primaryColor" as const, label: "Principale" },
              { key: "secondaryColor" as const, label: "Degrade" },
              { key: "accentColor" as const, label: "Accent / Titre" },
              { key: "backgroundColor" as const, label: "Fond de page" },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between rounded-xl bg-[#F7F8FC] border border-blue-100 px-3 py-2 cursor-pointer"
              >
                <span className="text-xs font-semibold text-slate-700">{item.label}</span>
                <input
                  type="color"
                  value={form.theme[item.key]}
                  onChange={(e) => updateTheme(item.key, e.target.value)}
                  className="h-7 w-9 rounded cursor-pointer border-0 bg-transparent"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-blue-100/70">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1">
                <Wand2 className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Style d&apos;animation
              </label>
              <select
                value={form.theme.animationStyle}
                onChange={(e) => updateTheme("animationStyle", e.target.value as AnimationStyle)}
                className={inputClass}
              >
                <option value="dynamic">Dynamique (degrades + flottement)</option>
                <option value="subtle">Subtil (apparitions douces)</option>
                <option value="none">Desactive</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-5">
              <input
                type="checkbox"
                checked={form.theme.enableTitleGradient}
                onChange={(e) => updateTheme("enableTitleGradient", e.target.checked)}
                className="rounded border-blue-300 text-[#1D4ED8]"
              />
              Degrade brillant sur les titres
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-5">
              <input
                type="checkbox"
                checked={form.theme.enableImageHoverZoom}
                onChange={(e) => updateTheme("enableImageHoverZoom", e.target.checked)}
                className="rounded border-blue-300 text-[#1D4ED8]"
              />
              Zoom fluide sur la banniere
            </label>
          </div>
        </section>

        {/* 2. IDENTITE & MEDIAS */}
        <section className={cardClass}>
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F2460] flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-[#1D4ED8]" />
            2. Identite visuelle & Medias
          </h2>
          <input
            type="text"
            required
            placeholder="Titre du Live *"
            value={form.title}
            onChange={(e) => updateField("title", e.target.value)}
            className={inputClass}
          />
          <input
            type="text"
            placeholder="Sous-titre / Accroche courte"
            value={form.subtitle}
            onChange={(e) => updateField("subtitle", e.target.value)}
            className={inputClass}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="url"
              required
              placeholder="URL Banniere Hero 16:9 *"
              value={form.bannerUrl}
              onChange={(e) => updateField("bannerUrl", e.target.value)}
              className={inputClass}
            />
            <input
              type="url"
              placeholder="URL Video explicative / Teaser (opt.)"
              value={form.teaserVideoUrl || ""}
              onChange={(e) => updateField("teaserVideoUrl", e.target.value)}
              className={inputClass}
            />
          </div>
        </section>

        {/* 3. SELECTEUR DE TYPE DE LIVE */}
        <section className={cardClass}>
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F2460] flex items-center gap-2">
            <Radio className="h-4 w-4 text-[#1D4ED8]" />
            3. Type de Live & Plateforme
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {CHANNELS.map((ch) => {
              const active = form.channel === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => updateField("channel", ch.id)}
                  className={`text-left rounded-xl p-3 border transition ${
                    active
                      ? "bg-gradient-to-br from-[#1E40AF] to-[#2563EB] text-white border-[#1D4ED8] shadow-md"
                      : "bg-[#F7F8FC] hover:bg-blue-50/70 text-slate-800 border-blue-100"
                  }`}
                >
                  <p className="text-xs font-bold">{ch.label}</p>
                  <p className={`text-[11px] mt-0.5 ${active ? "text-blue-100" : "text-slate-500"}`}>
                    {ch.desc}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#F7F8FC] border border-blue-100 p-4 space-y-3">
            <p className="text-xs font-bold text-[#1E40AF] flex items-center gap-1.5">
              <Settings2 className="h-3.5 w-3.5" />
              Parametres : {CHANNELS.find((c) => c.id === form.channel)?.label}
            </p>

            {(form.channel === "zoom" ||
              form.channel === "google_meet" ||
              form.channel === "google_classroom" ||
              form.channel === "youtube_live") && (
              <input
                type="url"
                placeholder="Lien d'acces ou URL YouTube Live"
                value={form.joinUrl || ""}
                onChange={(e) => updateField("joinUrl", e.target.value)}
                className={inputClass}
              />
            )}

            {(form.channel === "jitsi" || form.channel === "nana_live") && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Nom de la salle"
                  value={form.joinUrl || ""}
                  onChange={(e) => updateField("joinUrl", e.target.value)}
                  className={inputClass}
                />
                <input
                  type="text"
                  placeholder="Mot de passe (optionnel)"
                  value={roomPassword}
                  onChange={(e) => setRoomPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
            )}

            {form.channel === "multistreaming" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="url"
                  placeholder="URL du flux principal (HLS / Embed)"
                  value={form.joinUrl || ""}
                  onChange={(e) => updateField("joinUrl", e.target.value)}
                  className={inputClass}
                />
                <input
                  type="password"
                  placeholder="Cle RTMP multi-plateformes"
                  value={rtmpKey}
                  onChange={(e) => setRtmpKey(e.target.value)}
                  className={inputClass}
                />
              </div>
            )}

            {form.channel === "coaching_1to1" && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Jour (ex: Mar. 19 Dec)"
                    value={newSlotDate}
                    onChange={(e) => setNewSlotDate(e.target.value)}
                    className={inputClass}
                  />
                  <input
                    type="text"
                    placeholder="Heures (09:00, 14:00)"
                    value={newSlotTimes}
                    onChange={(e) => setNewSlotTimes(e.target.value)}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={addCoachingDay}
                    className="rounded-xl bg-[#1D4ED8] text-white text-xs font-bold px-3 py-2.5 flex items-center justify-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" />
                    Ajouter le jour
                  </button>
                </div>
                {form.coachingSlots?.map((slot, idx) => (
                  <div
                    key={`${slot.dateLabel}_${idx}`}
                    className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2 border border-blue-100 text-xs"
                  >
                    <span>
                      <strong>{slot.dateLabel} :</strong> {slot.times.join(" - ")}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          "coachingSlots",
                          (form.coachingSlots || []).filter((_, i) => i !== idx)
                        )
                      }
                      className="text-red-500 p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 4. PLANIFICATION & BOOKING */}
        <section className={cardClass}>
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F2460] flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#1D4ED8]" />
            4. Date, Booking & Statut
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <input
              type="datetime-local"
              required
              value={form.startDateIso.slice(0, 16)}
              onChange={(e) => updateField("startDateIso", e.target.value)}
              className={inputClass}
            />
            <input
              type="number"
              min={15}
              step={15}
              value={form.durationMinutes}
              onChange={(e) => updateField("durationMinutes", Number(e.target.value))}
              className={inputClass}
              placeholder="Duree (min)"
            />
            <input
              type="number"
              min={1}
              placeholder="Places max (opt.)"
              value={form.maxSeats || ""}
              onChange={(e) =>
                updateField("maxSeats", e.target.value ? Number(e.target.value) : undefined)
              }
              className={inputClass}
            />
            <select
              value={form.status}
              onChange={(e) => updateField("status", e.target.value as LiveStatus)}
              className={inputClass}
            >
              <option value="upcoming">A venir (Booking actif)</option>
              <option value="live">En direct</option>
              <option value="replay">Replay disponible</option>
            </select>
          </div>
        </section>

        {/* 5. ANNONCE RICHE & RESSOURCES */}
        <section className={cardClass}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F2460]">
              5. Annonce detaillee (Texte Riche)
            </h2>
            <div className="flex items-center gap-1 bg-[#F7F8FC] p-1 rounded-xl border border-blue-100">
              <button type="button" onClick={() => insertTag("b")} className="p-1.5 rounded-lg hover:bg-white">
                <Bold className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => insertTag("i")} className="p-1.5 rounded-lg hover:bg-white">
                <Italic className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => insertTag("ul")} className="p-1.5 rounded-lg hover:bg-white">
                <List className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => insertTag("a")} className="p-1.5 rounded-lg hover:bg-white">
                <LinkIcon className="h-4 w-4" />
              </button>
            </div>
          </div>

          <textarea
            rows={5}
            placeholder="Programme, objectifs et prerequis du live..."
            value={form.richTextHtml}
            onChange={(e) => updateField("richTextHtml", e.target.value)}
            className={inputClass}
          />

          <div className="pt-3 border-t border-blue-100/80 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="Nom du fichier ressource"
                value={newResourceLabel}
                onChange={(e) => setNewResourceLabel(e.target.value)}
                className={inputClass}
              />
              <input
                type="url"
                placeholder="URL du fichier"
                value={newResourceUrl}
                onChange={(e) => setNewResourceUrl(e.target.value)}
                className={inputClass}
              />
              <button
                type="button"
                onClick={addResource}
                className="rounded-xl bg-blue-50 text-[#1D4ED8] border border-blue-200 text-xs font-bold px-3 py-2.5 flex items-center justify-center gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Ajouter ressource
              </button>
            </div>
          </div>
        </section>
      </div>
    </form>
  );
};
