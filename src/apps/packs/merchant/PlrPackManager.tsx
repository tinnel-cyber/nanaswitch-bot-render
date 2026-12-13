import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Eye,
  FolderCheck,
  FolderClosed,
  Gift,
  Link2,
  Package,
  RefreshCw,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  applyPlrPackUpdate,
  createDemoPlrCourse,
  createPlrGiftCode,
  fetchTenantPlrCourses,
  fetchTenantPlrInstalls,
  redeemAndInstallPackCode,
  resolvePlrTenantId,
  togglePlrModuleActive,
  updatePlrCourse,
  updatePlrLesson,
  updatePlrModule,
  uploadLessonVideoCopyOnWrite,
} from '../plrApi';
import type { PlrManagedCourse, PlrPackInstall } from '../types';

export interface PlrPackManagerProps {
  tenantId?: string;
  storeSlug?: string;
  storeName?: string;
  storeLogoUrl?: string;
  onPreviewCourse?: (courseId: string) => void;
  onClose?: () => void;
}

/**
 * Espace Marchand & Gérant Délégué :
 * - Coller un lien/code de pack & installer en 1 clic
 * - Activer dossier par dossier (is_active) + régler le goutte-à-goutte (drip_delay_days)
 * - Personnaliser tarif (paiement unique / abonnement / gratuit), logo, certificat
 * - Remplacer une vidéo en Copy-on-Write (S3) ou coller un lien YouTube/R2/externe
 * - Générer des codes « Cours Cadeaux »
 */
export const PlrPackManager: React.FC<PlrPackManagerProps> = ({
  tenantId,
  storeSlug,
  storeName,
  onPreviewCourse,
  onClose,
}) => {
  const [activeTenantId, setActiveTenantId] = useState(tenantId || '');
  const [installs, setInstalls] = useState<PlrPackInstall[]>([]);
  const [courses, setCourses] = useState<PlrManagedCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingDemo, setCreatingDemo] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [shareCode, setShareCode] = useState('');
  const [installing, setInstalling] = useState(false);

  const [uploadState, setUploadState] = useState<Record<string, { busy: boolean; pct: number }>>({});
  const [generatedGift, setGeneratedGift] = useState<{ courseId: string; code: string } | null>(null);
  const [externalUrlDraft, setExternalUrlDraft] = useState<Record<string, string>>({});

  const notify = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      let tid = activeTenantId || tenantId || '';
      if (!tid) {
        tid = await resolvePlrTenantId(storeSlug, storeName);
        if (tid) setActiveTenantId(tid);
      }
      if (!tid) {
        setCourses([]);
        setInstalls([]);
        return;
      }
      const [inst, crs] = await Promise.all([
        fetchTenantPlrInstalls(tid),
        fetchTenantPlrCourses(tid),
      ]);
      setInstalls(inst);
      setCourses(crs);
    } catch (e: any) {
      notify('err', e?.message || 'Impossible de charger vos packs.');
    } finally {
      setLoading(false);
    }
  }, [activeTenantId, tenantId, storeSlug, storeName]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleInstallCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = shareCode.trim().replace(/^.*\/(?:pack|share)\//i, '');
    const tid = activeTenantId || tenantId || (await resolvePlrTenantId(storeSlug, storeName));
    if (!cleaned || !tid || installing) {
      if (!tid) notify('err', 'Connectez-vous en tant que marchand pour installer un pack.');
      return;
    }
    setActiveTenantId(tid);
    setInstalling(true);
    try {
      await redeemAndInstallPackCode(cleaned, tid);
      setShareCode('');
      notify('ok', 'Pack installé ! Activez maintenant vos dossiers un par un.');
      await loadAll();
    } catch (err: any) {
      notify('err', err?.message || 'Code de partage invalide ou expiré.');
    } finally {
      setInstalling(false);
    }
  };

  const handleCreateDemo = async () => {
    if (creatingDemo) return;
    setCreatingDemo(true);
    try {
      const tid = activeTenantId || tenantId || (await resolvePlrTenantId(storeSlug, storeName));
      if (!tid) {
        notify('err', 'Connectez-vous en tant que marchand pour créer votre formation de démonstration.');
        return;
      }
      setActiveTenantId(tid);
      await createDemoPlrCourse(tid, storeName);
      notify('ok', 'Formation de démonstration créée et publiée sur Digital Pro !');
      await loadAll();
    } catch (err: any) {
      notify('err', err?.message || 'Impossible de créer la formation de démonstration.');
    } finally {
      setCreatingDemo(false);
    }
  };

  const handleToggleModule = async (moduleId: string, nextActive: boolean) => {
    // Mise à jour optimiste pour fluidité mobile 3G/4G
    setCourses((prev) =>
      prev.map((c) => ({
        ...c,
        modules: c.modules.map((m) => (m.id === moduleId ? { ...m, is_active: nextActive } : m)),
      }))
    );
    try {
      await togglePlrModuleActive(moduleId, nextActive);
      notify('ok', nextActive ? 'Dossier activé et visible.' : 'Dossier masqué.');
    } catch (err: any) {
      await loadAll();
      notify('err', err?.message || 'Impossible de modifier ce dossier.');
    }
  };

  const handleReplaceVideoS3 = async (lessonId: string, file: File | null) => {
    if (!file) return;
    setUploadState((prev) => ({ ...prev, [lessonId]: { busy: true, pct: 0 } }));
    try {
      await uploadLessonVideoCopyOnWrite(lessonId, file, (pct) => {
        setUploadState((prev) => ({ ...prev, [lessonId]: { busy: true, pct } }));
      });
      notify('ok', 'Vidéo isolée enregistrée (la vidéo partagée des autres boutiques reste intacte).');
      await loadAll();
    } catch (err: any) {
      notify('err', err?.message || 'Échec de l\'upload vidéo.');
    } finally {
      setUploadState((prev) => ({ ...prev, [lessonId]: { busy: false, pct: 0 } }));
    }
  };

  const handleLinkExternalVideo = async (lessonId: string) => {
    const url = (externalUrlDraft[lessonId] || '').trim();
    if (!url) return;
    const provider = /youtu\.?be/i.test(url)
      ? 'youtube'
      : /vimeo\.com/i.test(url)
        ? 'vimeo'
        : /r2\.dev|cloudflarestorage/i.test(url)
          ? 'r2'
          : 'external';
    try {
      await updatePlrLesson(lessonId, { media_provider: provider, media_ref: url });
      setExternalUrlDraft((prev) => ({ ...prev, [lessonId]: '' }));
      notify('ok', `Lien vidéo (${provider}) associé à la leçon.`);
      await loadAll();
    } catch (err: any) {
      notify('err', err?.message || 'Erreur lors de l\'association du lien.');
    }
  };

  const handleCreateGift = async (courseId: string) => {
    try {
      const res = await createPlrGiftCode(courseId, 1);
      if (res?.code) {
        setGeneratedGift({ courseId, code: res.code });
        notify('ok', `Code cadeau généré : ${res.code}`);
      }
    } catch (err: any) {
      notify('err', err?.message || 'Impossible de générer un code cadeau.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F6F1] text-[#0F172A]">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Packs de Formation & Marque Blanche
            </p>
            <h1 className="text-xl font-extrabold text-[#1E3A8A] sm:text-2xl">
              {storeName ? `Studio Cours — ${storeName}` : 'Studio Packs & Formations'}
            </h1>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5E0D5] bg-white p-2 text-[#475569] hover:text-[#0F172A]"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {toast && (
          <div
            className={`mt-4 rounded-xl px-4 py-3 text-xs font-semibold ${
              toast.type === 'ok'
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Coller un lien/code de pack pour installer en 1 clic */}
        <form
          onSubmit={handleInstallCode}
          className="mt-5 rounded-2xl border border-[#1E3A8A]/15 bg-white p-5 shadow-xs"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[#1E3A8A]">
            <Package className="h-4 w-4" /> Installer un Pack par lien ou code de partage
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            Clonage léger instantané : vos dossiers arrivent désactivés afin que vous puissiez personnaliser votre
            branding, vos prix et vos vidéos avant publication.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={shareCode}
              onChange={(e) => setShareCode(e.target.value)}
              placeholder="Collez le code ou lien du pack (ex: A1B2C3D4E5F6)"
              className="flex-1 rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] px-4 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
            />
            <button
              type="submit"
              disabled={installing || !shareCode.trim()}
              className="rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-50"
            >
              {installing ? 'Installation...' : 'Installer en 1 clic'}
            </button>
          </div>
        </form>

        {/* Mises à jour disponibles */}
        {installs.some((i) => i.update_available) && (
          <div className="mt-4 space-y-2">
            {installs
              .filter((i) => i.update_available)
              .map((inst) => (
                <div
                  key={inst.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1D4ED8]/30 bg-[#1D4ED8]/5 px-4 py-3"
                >
                  <div className="text-xs">
                    <span className="font-bold text-[#1E3A8A]">{inst.pack?.title || 'Pack'}</span> : mise à jour v
                    {inst.pack?.version} disponible (installée : v{inst.installed_version}). Vos textes personnalisés
                    seront préservés.
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await applyPlrPackUpdate(inst.id, false);
                        notify('ok', 'Pack mis à jour avec succès.');
                        await loadAll();
                      } catch (err: any) {
                        notify('err', err?.message || 'Erreur mise à jour');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1E3A8A]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Mettre à jour
                  </button>
                </div>
              ))}
          </div>
        )}

        {/* Liste des formations installées */}
        <div className="mt-6 space-y-5">
          {loading ? (
            <p className="text-sm text-[#64748B]">Chargement de vos formations...</p>
          ) : courses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center">
              <p className="text-sm text-[#64748B]">
                Aucun pack installé sur cette boutique pour le moment. Collez un code de partage ci-dessus ou créez une
                formation de démonstration pour tester l&apos;espace de lecture Pro (Bleu Royal &amp; Blanc Cassé).
              </p>
              <button
                type="button"
                disabled={creatingDemo}
                onClick={handleCreateDemo}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-5 py-2.5 text-xs font-bold text-white shadow hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                <Package className="h-4 w-4" />
                {creatingDemo ? 'Création en cours...' : 'Créer une formation de démo (Aperçu Lecteur Pro)'}
              </button>
            </div>
          ) : (
            courses.map((course) => (
              <div key={course.id} className="overflow-hidden rounded-2xl border border-[#E5E0D5] bg-white shadow-xs">
                {/* En-tête cours + réglages tarif / publication */}
                <div className="border-b border-[#E5E0D5] bg-[#FAF8F4] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-extrabold text-[#1E3A8A]">{course.title}</h2>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {course.modules.filter((m) => m.is_active).length}/{course.modules.length} dossiers actifs •{' '}
                        {course.is_published ? 'Publié sur la boutique' : 'Brouillon privé'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {onPreviewCourse && (
                        <button
                          type="button"
                          onClick={() => onPreviewCourse(course.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#1D4ED8]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#1D4ED8] hover:bg-[#1D4ED8]/5"
                        >
                          <Eye className="h-3.5 w-3.5" /> Aperçu lecteur
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCreateGift(course.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs font-bold text-[#334155] hover:border-[#1D4ED8]"
                      >
                        <Gift className="h-3.5 w-3.5 text-[#1D4ED8]" /> Cours cadeau
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await updatePlrCourse(course.id, { is_published: !course.is_published });
                          await loadAll();
                        }}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-bold text-white ${
                          course.is_published ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-[#1D4ED8] hover:bg-[#1E3A8A]'
                        }`}
                      >
                        {course.is_published ? 'En vente ✓' : 'Mettre en vente'}
                      </button>
                    </div>
                  </div>

                  {generatedGift?.courseId === course.id && (
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900">
                      <span>
                        Code cadeau prêt : <strong className="font-mono">{generatedGift.code}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard?.writeText(generatedGift.code)}
                        className="inline-flex items-center gap-1 font-bold text-emerald-800"
                      >
                        <Copy className="h-3.5 w-3.5" /> Copier
                      </button>
                    </div>
                  )}

                  {/* Tarification rapide (Paiement unique / Abonnement / Gratuit) */}
                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <select
                      value={course.pricing_model}
                      onChange={async (e) => {
                        await updatePlrCourse(course.id, {
                          pricing_model: e.target.value,
                          billing_interval: e.target.value === 'subscription' ? course.billing_interval || 'month' : null,
                        });
                        await loadAll();
                      }}
                      className="rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="lifetime">Paiement unique (Accès à vie)</option>
                      <option value="subscription">Abonnement récurrent</option>
                      <option value="free">Gratuit (Aimant à prospects)</option>
                    </select>

                    <input
                      type="number"
                      min={0}
                      defaultValue={course.price}
                      onBlur={async (e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val) && val !== course.price) {
                          await updatePlrCourse(course.id, { price: val });
                          await loadAll();
                        }
                      }}
                      className="rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-xs font-semibold"
                      placeholder="Prix (FCFA)"
                    />

                    <label className="flex items-center gap-2 rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={course.certificate_enabled}
                        onChange={async (e) => {
                          await updatePlrCourse(course.id, { certificate_enabled: e.target.checked });
                          await loadAll();
                        }}
                      />
                      Certificat à 100%
                    </label>
                  </div>
                </div>

                {/* Dossiers (activation dossier par dossier + drip) */}
                <div className="divide-y divide-[#E5E0D5]">
                  {course.modules.map((mod) => (
                    <div key={mod.id} className="p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          {mod.is_active ? (
                            <FolderCheck className="h-5 w-5 text-emerald-600" />
                          ) : (
                            <FolderClosed className="h-5 w-5 text-[#94A3B8]" />
                          )}
                          <div>
                            <p className="text-sm font-bold text-[#0F172A]">{mod.title}</p>
                            <p className="text-[11px] text-[#64748B]">
                              {mod.lessons.length} leçon(s) • Goutte-à-goutte : J+{mod.drip_delay_days}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <label className="flex items-center gap-1 text-[11px] text-[#475569]">
                            J+
                            <input
                              type="number"
                              min={0}
                              defaultValue={mod.drip_delay_days}
                              onBlur={async (e) => {
                                const days = Math.max(0, Number(e.target.value) || 0);
                                if (days !== mod.drip_delay_days) {
                                  await updatePlrModule(mod.id, { drip_delay_days: days });
                                  await loadAll();
                                }
                              }}
                              className="w-14 rounded-lg border border-[#E5E0D5] bg-[#FAF8F4] px-2 py-1 text-xs"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => handleToggleModule(mod.id, !mod.is_active)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                              mod.is_active
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'bg-[#1D4ED8] text-white hover:bg-[#1E3A8A]'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {mod.is_active ? 'Actif' : 'Activer'}
                          </button>
                        </div>
                      </div>

                      {/* Leçons + Remplacement vidéo Copy-on-Write */}
                      <div className="mt-3 space-y-2 pl-7">
                        {mod.lessons.map((lesson) => {
                          const up = uploadState[lesson.id];
                          return (
                            <div
                              key={lesson.id}
                              className="flex flex-col gap-2 rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] p-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-[#0F172A]">{lesson.title}</p>
                                <p className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                                  <Video className="h-3 w-3 text-[#1D4ED8]" />
                                  Source : {lesson.media_provider}
                                  {lesson.is_customized && (
                                    <span className="rounded bg-[#1D4ED8]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                                      Personnalisée
                                    </span>
                                  )}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#1D4ED8]/30 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#1D4ED8] hover:bg-[#1D4ED8]/5">
                                  <Upload className="h-3.5 w-3.5" />
                                  {up?.busy ? `Envoi ${up.pct}%` : 'Remplacer vidéo (S3)'}
                                  <input
                                    type="file"
                                    accept="video/*,audio/*"
                                    className="hidden"
                                    disabled={up?.busy}
                                    onChange={(e) => handleReplaceVideoS3(lesson.id, e.target.files?.[0] || null)}
                                  />
                                </label>

                                <div className="flex items-center gap-1">
                                  <input
                                    type="url"
                                    value={externalUrlDraft[lesson.id] || ''}
                                    onChange={(e) =>
                                      setExternalUrlDraft((prev) => ({ ...prev, [lesson.id]: e.target.value }))
                                    }
                                    placeholder="Lien YouTube / R2..."
                                    className="w-36 rounded-lg border border-[#E5E0D5] bg-white px-2 py-1 text-[11px]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleLinkExternalVideo(lesson.id)}
                                    className="rounded-lg bg-[#0F172A] p-1.5 text-white hover:bg-[#1E3A8A]"
                                    title="Associer le lien vidéo"
                                  >
                                    <Link2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default PlrPackManager;
