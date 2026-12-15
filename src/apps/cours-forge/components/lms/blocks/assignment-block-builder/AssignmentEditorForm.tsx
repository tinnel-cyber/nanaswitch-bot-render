import React, { useState } from "react";
import {
  Save,
  Eye,
  FileText,
  Video,
  Presentation,
  Image as ImageIcon,
  Paperclip,
  Calendar,
  Award,
  Plus,
  Trash2,
  Bold,
  Italic,
  List,
  CheckSquare,
  Link as LinkIcon,
  Sparkles,
  Palette,
  Wand2,
} from "lucide-react";
import {
  AssignmentBlockData,
  SubmissionMode,
  AnimationStyle,
  ASSIGNMENT_THEME_PRESETS,
} from "./types";

interface AssignmentEditorFormProps {
  initialData?: Partial<AssignmentBlockData>;
  onSave: (data: AssignmentBlockData) => void;
  onPreview?: (data: AssignmentBlockData) => void;
}

export const AssignmentEditorForm: React.FC<AssignmentEditorFormProps> = ({
  initialData,
  onSave,
  onPreview,
}) => {
  const [form, setForm] = useState<AssignmentBlockData>({
    id: initialData?.id || `assign_${Date.now()}`,
    title: initialData?.title || "",
    subtitle: initialData?.subtitle || "",
    dueDateIso: initialData?.dueDateIso || new Date().toISOString().slice(0, 16),
    maxScore: initialData?.maxScore ?? 20,
    submissionMode: initialData?.submissionMode || "text_and_file",
    allowLateSubmission: initialData?.allowLateSubmission ?? true,
    instructionsHtml: initialData?.instructionsHtml || "",
    explainerVideoUrl: initialData?.explainerVideoUrl || "",
    slidesEmbedUrl: initialData?.slidesEmbedUrl || "",
    images: initialData?.images || [],
    resources: initialData?.resources || [],
    theme: initialData?.theme || ASSIGNMENT_THEME_PRESETS.royal_blue.config,
  });

  const [newImgUrl, setNewImgUrl] = useState("");
  const [newImgCaption, setNewImgCaption] = useState("");
  const [newResLabel, setNewResLabel] = useState("");
  const [newResUrl, setNewResUrl] = useState("");

  const updateField = <K extends keyof AssignmentBlockData>(
    key: K,
    value: AssignmentBlockData[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateTheme = <K extends keyof AssignmentBlockData["theme"]>(
    key: K,
    value: AssignmentBlockData["theme"][K]
  ) => {
    setForm((prev) => ({
      ...prev,
      theme: { ...prev.theme, presetId: "custom", [key]: value },
    }));
  };

  const insertTag = (tag: "b" | "i" | "ul" | "check" | "a") => {
    const snippets = {
      b: "<strong>Texte important</strong>",
      i: "<em>Note</em>",
      ul: "\n<ul>\n  <li>Etape 1</li>\n  <li>Etape 2</li>\n</ul>",
      check:
        "\n<ul>\n  <li>[ ] Critere a valider 1</li>\n  <li>[ ] Critere a valider 2</li>\n</ul>",
      a: '<a href="https://">Lien de reference</a>',
    };
    updateField("instructionsHtml", `${form.instructionsHtml} ${snippets[tag]}`);
  };

  const addImage = () => {
    if (!newImgUrl.trim()) return;
    updateField("images", [
      ...form.images,
      { id: `img_${Date.now()}`, url: newImgUrl.trim(), caption: newImgCaption.trim() },
    ]);
    setNewImgUrl("");
    setNewImgCaption("");
  };

  const addResource = () => {
    if (!newResLabel.trim() || !newResUrl.trim()) return;
    updateField("resources", [
      ...form.resources,
      {
        id: `res_${Date.now()}`,
        label: newResLabel.trim(),
        type: "Fichier",
        url: newResUrl.trim(),
      },
    ]);
    setNewResLabel("");
    setNewResUrl("");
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
      className="min-h-screen bg-[#F7F8FC] bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.07),_transparent_55%)] text-slate-900 pb-24"
    >
      {/* BARRE SUPERIEURE STICKY */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-lg border-b border-blue-100/80 px-4 sm:px-6 py-3.5 shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Constructeur de cours - Bloc Devoir
            </p>
            <h1 className="text-base sm:text-lg font-extrabold text-[#0F2460]">
              Rediger le devoir, les medias & le theme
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
                <span className="hidden sm:inline">Apercu eleve</span>
              </button>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] hover:brightness-110 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-md shadow-blue-700/25 transition"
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
            {Object.values(ASSIGNMENT_THEME_PRESETS).map((preset) => {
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
              Zoom fluide sur les images
            </label>
          </div>
        </section>

        {/* 2. PARAMETRES DU DEVOIR */}
        <section className={cardClass}>
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F2460] flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#1D4ED8]" />
            2. Informations generales & Remise
          </h2>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Titre du devoir *
              </label>
              <input
                type="text"
                required
                placeholder="Ex : Projet pratique - Creer une page de vente complete"
                value={form.title}
                onChange={(e) => updateField("title", e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Resume / Objectif court (optionnel)
              </label>
              <input
                type="text"
                placeholder="Ex : Mettez en pratique les concepts du module 2 avec un cas reel."
                value={form.subtitle || ""}
                onChange={(e) => updateField("subtitle", e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Date limite *
              </label>
              <input
                type="datetime-local"
                required
                value={form.dueDateIso.slice(0, 16)}
                onChange={(e) => updateField("dueDateIso", e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1">
                <Award className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Bareme (points)
              </label>
              <input
                type="number"
                min={1}
                value={form.maxScore}
                onChange={(e) => updateField("maxScore", Number(e.target.value))}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Format de remise attendu
              </label>
              <select
                value={form.submissionMode}
                onChange={(e) => updateField("submissionMode", e.target.value as SubmissionMode)}
                className={inputClass}
              >
                <option value="text_and_file">Texte riche + Fichiers</option>
                <option value="file_only">Depot de fichiers uniquement</option>
                <option value="text_only">Reponse texte uniquement</option>
                <option value="link_only">Lien externe (Drive, Figma, GitHub...)</option>
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.allowLateSubmission}
              onChange={(e) => updateField("allowLateSubmission", e.target.checked)}
              className="rounded border-blue-300 text-[#1D4ED8] focus:ring-[#2563EB]"
            />
            Autoriser les remises en retard (avec mention En retard)
          </label>
        </section>

        {/* 3. CONSIGNE EN TEXTE RICHE */}
        <section className={cardClass}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F2460]">
              3. Redaction complete de la consigne (Texte Riche)
            </h2>
            <div className="flex items-center gap-1 bg-[#F7F8FC] p-1 rounded-xl border border-blue-100">
              <button
                type="button"
                onClick={() => insertTag("b")}
                title="Gras"
                className="p-1.5 rounded-lg hover:bg-white text-slate-700 hover:text-[#1D4ED8]"
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => insertTag("i")}
                title="Italique"
                className="p-1.5 rounded-lg hover:bg-white text-slate-700 hover:text-[#1D4ED8]"
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => insertTag("ul")}
                title="Liste"
                className="p-1.5 rounded-lg hover:bg-white text-slate-700 hover:text-[#1D4ED8]"
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => insertTag("check")}
                title="Checklist"
                className="p-1.5 rounded-lg hover:bg-white text-slate-700 hover:text-[#1D4ED8]"
              >
                <CheckSquare className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => insertTag("a")}
                title="Lien"
                className="p-1.5 rounded-lg hover:bg-white text-slate-700 hover:text-[#1D4ED8]"
              >
                <LinkIcon className="h-4 w-4" />
              </button>
            </div>
          </div>

          <textarea
            rows={6}
            placeholder="Detaillez les objectifs, les etapes a suivre et les criteres d'evaluation..."
            value={form.instructionsHtml}
            onChange={(e) => updateField("instructionsHtml", e.target.value)}
            className={`${inputClass} leading-relaxed`}
          />
        </section>

        {/* 4. VIDEO & SLIDES */}
        <section className={cardClass}>
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F2460] flex items-center gap-2">
            <Video className="h-4 w-4 text-[#1D4ED8]" />
            4. Video explicative & Slides de presentation
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1">
                <Video className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Video de consigne (URL MP4 / Stream)
              </label>
              <input
                type="url"
                placeholder="https://.../consigne-video.mp4"
                value={form.explainerVideoUrl || ""}
                onChange={(e) => updateField("explainerVideoUrl", e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1">
                <Presentation className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Slides (URL Google Slides Embed / PDF)
              </label>
              <input
                type="url"
                placeholder="https://docs.google.com/presentation/.../embed"
                value={form.slidesEmbedUrl || ""}
                onChange={(e) => updateField("slidesEmbedUrl", e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </section>

        {/* 5. IMAGES & SCHEMAS */}
        <section className={cardClass}>
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F2460] flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-[#1D4ED8]" />
            5. Images, maquettes & schemas
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="url"
              placeholder="URL de l'image"
              value={newImgUrl}
              onChange={(e) => setNewImgUrl(e.target.value)}
              className={inputClass}
            />
            <input
              type="text"
              placeholder="Legende (optionnel)"
              value={newImgCaption}
              onChange={(e) => setNewImgCaption(e.target.value)}
              className={inputClass}
            />
            <button
              type="button"
              onClick={addImage}
              className="rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1D4ED8] border border-blue-200 text-xs font-bold px-3 py-2.5 flex items-center justify-center gap-1.5 transition"
            >
              <Plus className="h-4 w-4" />
              Ajouter l&apos;image
            </button>
          </div>

          {form.images.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
              {form.images.map((img) => (
                <div
                  key={img.id}
                  className="relative group rounded-xl overflow-hidden border border-blue-100 bg-[#F7F8FC]"
                >
                  <img
                    src={img.url}
                    alt={img.caption || "Image"}
                    className="h-28 w-full object-cover"
                  />
                  {img.caption && (
                    <p className="p-2 text-[11px] font-medium text-slate-700 truncate">
                      {img.caption}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        "images",
                        form.images.filter((i) => i.id !== img.id)
                      )
                    }
                    className="absolute top-2 right-2 rounded-lg bg-white/90 p-1 text-red-600 shadow hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 6. FICHIERS RESSOURCES */}
        <section className={cardClass}>
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F2460] flex items-center gap-2">
            <Paperclip className="h-4 w-4 text-[#1D4ED8]" />
            6. Fichiers ressources a telecharger
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="Nom (ex : Modele Excel, Brief PDF, ZIP)"
              value={newResLabel}
              onChange={(e) => setNewResLabel(e.target.value)}
              className={inputClass}
            />
            <input
              type="url"
              placeholder="URL du fichier"
              value={newResUrl}
              onChange={(e) => setNewResUrl(e.target.value)}
              className={inputClass}
            />
            <button
              type="button"
              onClick={addResource}
              className="rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1D4ED8] border border-blue-200 text-xs font-bold px-3 py-2.5 flex items-center justify-center gap-1.5 transition"
            >
              <Plus className="h-4 w-4" />
              Ajouter le fichier
            </button>
          </div>

          {form.resources.length > 0 && (
            <div className="space-y-2 pt-1">
              {form.resources.map((res) => (
                <div
                  key={res.id}
                  className="flex items-center justify-between rounded-xl bg-[#F7F8FC] px-3.5 py-2.5 border border-blue-100 text-xs"
                >
                  <span className="font-semibold text-slate-800 truncate">{res.label}</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        "resources",
                        form.resources.filter((r) => r.id !== res.id)
                      )
                    }
                    className="text-red-500 hover:text-red-700 p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </form>
  );
};
