import React, { useState } from "react";
import {
  Calendar,
  Award,
  FileText,
  Download,
  UploadCloud,
  CheckCircle2,
  Send,
  Link as LinkIcon,
  Presentation,
  Play,
  X,
} from "lucide-react";
import {
  AssignmentBlockData,
  StudentSubmissionPayload,
  ASSIGNMENT_THEME_PRESETS,
} from "./types";

interface AssignmentStudentViewProps {
  data: AssignmentBlockData;
  onSubmitWork: (payload: StudentSubmissionPayload) => void;
}

export const AssignmentStudentView: React.FC<AssignmentStudentViewProps> = ({
  data,
  onSubmitWork,
}) => {
  const theme = data.theme || ASSIGNMENT_THEME_PRESETS.royal_blue.config;
  const [textResponse, setTextResponse] = useState("");
  const [externalLink, setExternalLink] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const isAnimated = theme.animationStyle !== "none";
  const isDynamic = theme.animationStyle === "dynamic";
  const primaryGradient = `linear-gradient(${theme.gradientAngle}deg, ${theme.primaryColor}, ${theme.secondaryColor})`;

  const titleGradientStyle: React.CSSProperties = theme.enableTitleGradient
    ? {
        backgroundImage: `linear-gradient(90deg, #FFFFFF 0%, ${theme.accentColor} 55%, #FFFFFF 100%)`,
        backgroundSize: isDynamic ? "200% auto" : "100% auto",
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
      }
    : { color: "#FFFFFF" };

  const formattedDueDate = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(data.dueDateIso));

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    setFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitWork({
      assignmentId: data.id,
      textResponseHtml: textResponse,
      externalLink: externalLink || undefined,
      attachedFiles: files,
      submittedAtIso: new Date().toISOString(),
    });
    setSubmitted(true);
  };

  return (
    <div
      className="min-h-screen text-slate-900 py-6 sm:py-8 px-4 sm:px-6 transition-colors duration-300"
      style={{
        backgroundColor: theme.backgroundColor,
        backgroundImage: `radial-gradient(ellipse at top, ${theme.secondaryColor}1A, transparent 58%)`,
      }}
    >
      {/* Animations CSS autonomes */}
      <style>{`
        @keyframes assignFadeUp {
          from { opacity: 0; transform: translateY(18px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes assignGradientShift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes assignFloatSlow {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-4px); }
        }
        .assign-anim-fade { animation: assignFadeUp 0.65s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .assign-anim-delay-1 { animation-delay: 0.12s; }
        .assign-anim-delay-2 { animation-delay: 0.24s; }
        .assign-anim-gradient { animation: assignGradientShift 5s ease infinite; }
        .assign-anim-float { animation: assignFloatSlow 3.6s ease-in-out infinite; }
      `}</style>

      <div className="max-w-4xl mx-auto space-y-6">
        {/* EN-TETE DU DEVOIR */}
        <header
          className={`relative overflow-hidden rounded-2xl sm:rounded-3xl p-6 sm:p-8 text-white ${
            isAnimated ? "assign-anim-fade" : ""
          }`}
          style={{
            backgroundImage: primaryGradient,
            boxShadow: `0 22px 50px -15px ${theme.primaryColor}55`,
          }}
        >
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md px-3 py-1 text-xs font-semibold border border-white/20">
              <FileText className="h-3.5 w-3.5" />
              DEVOIR PRATIQUE
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-bold shadow-sm ${
                isDynamic ? "assign-anim-float" : ""
              }`}
              style={{ color: theme.primaryColor }}
            >
              <Award className="h-3.5 w-3.5" />
              Note sur {data.maxScore} pts
            </span>
          </div>

          <h1
            className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
              isDynamic && theme.enableTitleGradient ? "assign-anim-gradient" : ""
            }`}
            style={titleGradientStyle}
          >
            {data.title}
          </h1>

          {data.subtitle && (
            <p className="mt-2 text-sm sm:text-base text-white/90">{data.subtitle}</p>
          )}

          <p className="mt-4 text-sm text-white/90 flex items-center gap-2 capitalize">
            <Calendar className="h-4 w-4 shrink-0" style={{ color: theme.accentColor }} />
            Date limite : <strong className="text-white">{formattedDueDate}</strong>
          </p>
        </header>

        {/* CONSIGNE EN TEXTE RICHE */}
        <section
          className={`rounded-2xl backdrop-blur-md p-6 sm:p-8 border border-white ${
            isAnimated ? "assign-anim-fade assign-anim-delay-1" : ""
          }`}
          style={{
            backgroundColor: `${theme.cardBgColor}F7`,
            boxShadow: `0 12px 35px -12px ${theme.primaryColor}1A`,
          }}
        >
          <h2
            className="text-base font-extrabold mb-4 pb-3 border-b border-slate-100"
            style={{ color: theme.primaryColor }}
          >
            Consignes du formateur
          </h2>
          <div
            className="prose prose-slate max-w-none"
            dangerouslySetInnerHTML={{ __html: data.instructionsHtml }}
          />
        </section>

        {/* VIDEO EXPLICATIVE */}
        {data.explainerVideoUrl && (
          <section
            className={`rounded-2xl p-4 sm:p-5 border border-white transition-all duration-300 hover:-translate-y-0.5 ${
              isAnimated ? "assign-anim-fade assign-anim-delay-1" : ""
            }`}
            style={{
              backgroundColor: `${theme.cardBgColor}F5`,
              boxShadow: `0 12px 35px -12px ${theme.primaryColor}1E`,
            }}
          >
            <p
              className="text-xs font-bold uppercase tracking-wider mb-3 flex items-center gap-1.5"
              style={{ color: theme.secondaryColor }}
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Explication video
            </p>
            <div className="aspect-video w-full overflow-hidden rounded-xl bg-slate-950">
              <video
                src={data.explainerVideoUrl}
                controls
                className="h-full w-full object-cover"
              />
            </div>
          </section>
        )}

        {/* SLIDES INTEGREES */}
        {data.slidesEmbedUrl && (
          <section
            className="rounded-2xl p-4 sm:p-5 border border-white"
            style={{
              backgroundColor: theme.cardBgColor,
              boxShadow: `0 12px 35px -12px ${theme.primaryColor}1A`,
            }}
          >
            <p
              className="text-xs font-bold uppercase tracking-wider mb-3 flex items-center gap-1.5"
              style={{ color: theme.secondaryColor }}
            >
              <Presentation className="h-4 w-4" />
              Presentation / Slides
            </p>
            <div
              className="aspect-[16/10] w-full overflow-hidden rounded-xl border border-slate-100"
              style={{ backgroundColor: theme.backgroundColor }}
            >
              <iframe
                src={data.slidesEmbedUrl}
                title="Slides du devoir"
                className="h-full w-full"
                allowFullScreen
              />
            </div>
          </section>
        )}

        {/* GALERIE D'IMAGES */}
        {data.images.length > 0 && (
          <section
            className="rounded-2xl p-5 sm:p-6 border border-white"
            style={{
              backgroundColor: theme.cardBgColor,
              boxShadow: `0 12px 35px -12px ${theme.primaryColor}1A`,
            }}
          >
            <h3
              className="text-xs font-bold uppercase tracking-wider mb-3"
              style={{ color: theme.primaryColor }}
            >
              Modeles & Visuels de reference
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {data.images.map((img) => (
                <figure
                  key={img.id}
                  className="group overflow-hidden rounded-xl border border-slate-100"
                  style={{ backgroundColor: theme.backgroundColor }}
                >
                  <div className="overflow-hidden">
                    <img
                      src={img.url}
                      alt={img.caption || "Reference"}
                      className={`w-full h-52 object-cover transition-transform duration-500 ease-out ${
                        theme.enableImageHoverZoom ? "group-hover:scale-105" : ""
                      }`}
                    />
                  </div>
                  {img.caption && (
                    <figcaption className="p-2.5 text-xs font-medium text-slate-600">
                      {img.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* FICHIERS RESSOURCES */}
        {data.resources.length > 0 && (
          <section
            className="rounded-2xl p-5 sm:p-6 border border-white"
            style={{
              backgroundColor: theme.cardBgColor,
              boxShadow: `0 12px 35px -12px ${theme.primaryColor}18`,
            }}
          >
            <h3
              className="text-xs font-bold uppercase tracking-wider mb-3"
              style={{ color: theme.primaryColor }}
            >
              Fichiers a telecharger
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
                  <span className="text-sm font-semibold text-slate-800">{res.label}</span>
                  <Download className="h-4 w-4" style={{ color: theme.secondaryColor }} />
                </a>
              ))}
            </div>
          </section>
        )}

        {/* ZONE DE REMISE DU DEVOIR (ELEVE) */}
        <section
          className={`relative overflow-hidden rounded-2xl sm:rounded-3xl p-6 sm:p-8 border border-white ring-1 ring-black/5 ${
            isAnimated ? "assign-anim-fade assign-anim-delay-2" : ""
          }`}
          style={{
            backgroundColor: theme.cardBgColor,
            boxShadow: `0 20px 50px -15px ${theme.primaryColor}2E`,
          }}
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
            style={{ backgroundImage: primaryGradient }}
          />

          <h2 className="text-lg font-extrabold mb-4" style={{ color: theme.primaryColor }}>
            Votre remise de devoir
          </h2>

          {submitted ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex items-center gap-3 text-emerald-800">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-sm">Devoir envoye avec succes !</p>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Votre formateur a bien recu votre travail et pourra le corriger prochainement.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {(data.submissionMode === "text_only" ||
                data.submissionMode === "text_and_file") && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Votre reponse redigee
                  </label>
                  <textarea
                    rows={5}
                    placeholder="Redigez votre reponse, vos explications ou vos commentaires pour le formateur..."
                    value={textResponse}
                    onChange={(e) => setTextResponse(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-200 p-3.5 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                  />
                </div>
              )}

              {data.submissionMode === "link_only" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <LinkIcon className="h-3.5 w-3.5" style={{ color: theme.secondaryColor }} />
                    Lien vers votre travail (Google Drive, Figma, GitHub, site...)
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="https://..."
                    value={externalLink}
                    onChange={(e) => setExternalLink(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                  />
                </div>
              )}

              {(data.submissionMode === "file_only" ||
                data.submissionMode === "text_and_file") && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Joindre vos fichiers (PDF, images, video, ZIP...)
                  </label>
                  <label
                    className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 cursor-pointer transition text-center hover:opacity-90"
                    style={{
                      borderColor: `${theme.secondaryColor}66`,
                      backgroundColor: theme.backgroundColor,
                    }}
                  >
                    <UploadCloud
                      className="h-7 w-7 mb-2"
                      style={{ color: theme.secondaryColor }}
                    />
                    <span className="text-sm font-semibold" style={{ color: theme.primaryColor }}>
                      Cliquez pour selectionner vos fichiers
                    </span>
                    <span className="text-xs text-slate-500 mt-0.5">
                      PDF, DOCX, PNG, JPG, MP4 ou ZIP
                    </span>
                    <input type="file" multiple onChange={handleFileChange} className="hidden" />
                  </label>

                  {files.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {files.map((f, idx) => (
                        <div
                          key={`${f.name}_${idx}`}
                          className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2 border border-slate-200 text-xs"
                        >
                          <span className="font-medium text-slate-800 truncate">{f.name}</span>
                          <button
                            type="button"
                            onClick={() => setFiles(files.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                className="w-full sm:w-auto rounded-xl px-6 py-3.5 text-sm font-bold text-white transition-all duration-300 hover:brightness-110 active:scale-[0.98] flex items-center justify-center gap-2"
                style={{
                  backgroundImage: primaryGradient,
                  boxShadow: `0 12px 26px -6px ${theme.secondaryColor}70`,
                }}
              >
                <Send className="h-4 w-4" />
                Soumettre mon devoir
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
};
