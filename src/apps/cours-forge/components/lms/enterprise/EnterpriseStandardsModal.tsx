import React, { useEffect, useState } from 'react';
import {
  X,
  ShieldCheck,
  Package,
  Activity,
  Link2,
  Play,
  RefreshCw,
  Copy,
  Check,
  Send,
  Plus,
} from 'lucide-react';
import { ScormPlayerModal } from './ScormPlayerModal';

export interface EnterpriseStandardsModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseId?: string;
  studentId?: string;
}

export const EnterpriseStandardsModal: React.FC<EnterpriseStandardsModalProps> = ({
  isOpen,
  onClose,
  courseId = 'course-masterclass-ia',
  studentId = 'instructor-preview',
}) => {
  const [activeTab, setActiveTab] = useState<'scorm' | 'xapi' | 'lti'>('scorm');
  const [scormUrl, setScormUrl] = useState('');
  const [scormVersion, setScormVersion] = useState<'1.2' | '2004'>('1.2');
  const [isScormPlayerOpen, setIsScormPlayerOpen] = useState(false);
  const [scormSessions, setScormSessions] = useState<any[]>([]);

  const [xapiStatements, setXapiStatements] = useState<any[]>([]);
  const [loadingXapi, setLoadingXapi] = useState(false);

  const [ltiConfig, setLtiConfig] = useState<any>(null);
  const [ltiPlatforms, setLtiPlatforms] = useState<any[]>([]);
  const [newPlatformName, setNewPlatformName] = useState('');
  const [newPlatformIssuer, setNewPlatformIssuer] = useState('');
  const [newPlatformClientId, setNewPlatformClientId] = useState('');
  const [ltiTestResult, setLtiTestResult] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fetchScormSessions = async () => {
    try {
      const r = await fetch('/api/lms/scorm/sessions/all');
      const data = await r.json();
      setScormSessions(Array.isArray(data?.sessions) ? data.sessions : []);
    } catch {
      setScormSessions([]);
    }
  };

  const fetchXapi = async () => {
    setLoadingXapi(true);
    try {
      const r = await fetch('/api/xapi/statements?limit=25');
      const data = await r.json();
      setXapiStatements(Array.isArray(data?.statements) ? data.statements : []);
    } catch {
      setXapiStatements([]);
    } finally {
      setLoadingXapi(false);
    }
  };

  const fetchLti = async () => {
    try {
      const [cfgRes, platRes] = await Promise.all([
        fetch('/api/lti/config'),
        fetch('/api/lti/platforms'),
      ]);
      const cfg = await cfgRes.json();
      const plat = await platRes.json();
      setLtiConfig(cfg);
      setLtiPlatforms(Array.isArray(plat?.platforms) ? plat.platforms : []);
    } catch {}
  };

  useEffect(() => {
    if (!isOpen) return;
    fetchScormSessions();
    fetchXapi();
    fetchLti();
  }, [isOpen]);

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleSendTestXapi = async () => {
    await fetch('/api/xapi/statements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actor: { name: studentId, mbox: `mailto:${studentId}@nana.academy` },
        verb: { id: 'http://adlnet.gov/expapi/verbs/completed', display: { fr: 'a terminé' } },
        object: {
          id: `https://nana.academy/course/${courseId}`,
          definition: { name: { fr: 'Module Test Enterprise xAPI' } },
        },
        result: { completion: true, success: true, score: { raw: 96, max: 100, scaled: 0.96 } },
      }),
    });
    fetchXapi();
  };

  const handleAddLtiPlatform = async () => {
    if (!newPlatformIssuer.trim() || !newPlatformClientId.trim()) return;
    await fetch('/api/lti/platforms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newPlatformName.trim() || 'Moodle / Canvas',
        issuer: newPlatformIssuer.trim(),
        clientId: newPlatformClientId.trim(),
      }),
    });
    setNewPlatformName('');
    setNewPlatformIssuer('');
    setNewPlatformClientId('');
    fetchLti();
  };

  const handleTestLtiLaunch = async () => {
    const r = await fetch('/api/lti/launch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId,
        name: studentId,
        courseId,
        iss: ltiPlatforms[0]?.issuer || 'https://moodle.example.edu',
      }),
    });
    const data = await r.json();
    if (data?.ok) {
      setLtiTestResult(`✅ Launch SSO généré : ${data.redirectUrl}`);
      fetchXapi();
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
        <div className="w-full max-w-4xl max-h-[88vh] bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-300">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-white">
                  Standards Enterprise LMS (SCORM • xAPI • LTI 1.3)
                </h2>
                <p className="text-xs text-slate-400">
                  Persistance Supabase active • Universités, Ministères, Moodle, Canvas &amp; Articulate
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-6 pt-3 border-b border-slate-800 flex items-center gap-2 bg-slate-950/40">
            {[
              { id: 'scorm', label: 'SCORM 1.2 / 2004', icon: Package },
              { id: 'xapi', label: 'xAPI / LRS', icon: Activity },
              { id: 'lti', label: 'LTI 1.3 (Moodle / Canvas)', icon: Link2 },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as any)}
                  className={`px-4 py-2.5 text-xs font-black border-b-2 flex items-center gap-2 cursor-pointer transition ${
                    active
                      ? 'border-amber-400 text-amber-300'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {activeTab === 'scorm' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
                  <h3 className="text-xs font-black uppercase text-amber-400">
                    Lancer ou tester un module SCORM (.zip décompressé / URL imsmanifest)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="text-[11px] font-bold text-slate-400 block mb-1">
                        URL du point d’entrée SCORM (laisser vide pour le module de test interactif)
                      </label>
                      <input
                        type="url"
                        value={scormUrl}
                        onChange={(e) => setScormUrl(e.target.value)}
                        placeholder="https://cdn.votredomaine.com/scorm/index_lms.html"
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none focus:border-amber-400 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 block mb-1">
                        Version SCORM
                      </label>
                      <select
                        value={scormVersion}
                        onChange={(e) => setScormVersion(e.target.value as '1.2' | '2004')}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white font-bold outline-none"
                      >
                        <option value="1.2">SCORM 1.2 (window.API)</option>
                        <option value="2004">SCORM 2004 (API_1484_11)</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsScormPlayerOpen(true)}
                      className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs inline-flex items-center gap-2 cursor-pointer shadow-lg"
                    >
                      <Play className="w-4 h-4" />
                      <span>Ouvrir le Lecteur SCORM &amp; Tester la Télémétrie</span>
                    </button>
                    <button
                      type="button"
                      onClick={fetchScormSessions}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Actualiser les sessions ({scormSessions.length})</span>
                    </button>
                  </div>
                </div>

                {scormSessions.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-black uppercase text-slate-400">
                      Sessions SCORM persistées (Supabase)
                    </h4>
                    {scormSessions.map((sess, i) => (
                      <div
                        key={sess.session_id || sess.sessionId || i}
                        className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-white">{sess.student_id || sess.studentId}</span>{' '}
                          <span className="text-slate-400">• {sess.course_id || sess.courseId} / {sess.lesson_id || sess.lessonId}</span>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-bold">
                            {sess.lesson_status || sess.lessonStatus}
                          </span>
                          {(sess.score_raw ?? sess.scoreRaw) !== null && (
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold">
                              {sess.score_raw ?? sess.scoreRaw}/{sess.score_max ?? sess.scoreMax ?? 100}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'xapi' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-black uppercase text-emerald-400">
                      Learning Record Store (LRS) xAPI v1.0.3
                    </h3>
                    <p className="text-[11px] text-slate-400 font-mono">
                      Endpoint : POST / GET /api/xapi/statements
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSendTestXapi}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Émettre un Statement Test</span>
                    </button>
                    <button
                      type="button"
                      onClick={fetchXapi}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingXapi ? 'animate-spin' : ''}`} />
                      <span>Actualiser</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {xapiStatements.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-slate-950/70 border border-slate-800 text-center text-xs text-slate-400">
                      Aucun statement xAPI enregistré pour le moment. Cliquez sur « Émettre un Statement Test », complétez une leçon ou testez le lecteur SCORM.
                    </div>
                  ) : (
                    xapiStatements.map((st) => (
                      <div
                        key={st.id}
                        className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-white">
                            {st.actor?.name || st.actor_name || 'Apprenant'}
                          </span>{' '}
                          <span className="text-amber-300 font-semibold">
                            {st.verb?.display?.fr || st.verb?.id || st.verb_id}
                          </span>{' '}
                          <span className="text-slate-300">
                            {st.object?.definition?.name?.fr || st.object?.id || st.activity_id}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          {st.result?.score?.raw !== undefined && (
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold">
                              {st.result.score.raw}/{st.result.score.max || 100}
                            </span>
                          )}
                          <span className="text-slate-500">
                            {new Date(st.stored || st.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'lti' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-black uppercase text-indigo-400">
                      Paramètres LTI 1.3 à copier dans Moodle / Canvas / Blackboard
                    </h3>
                    <button
                      type="button"
                      onClick={handleTestLtiLaunch}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Tester Lancement LTI 1.3
                    </button>
                  </div>
                  {ltiTestResult && (
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-300">
                      {ltiTestResult}
                    </div>
                  )}
                  {[
                    { key: 'oidc', label: 'OIDC Initiation Login URL', val: ltiConfig?.oidc_initiation_url || '/api/lti/login' },
                    { key: 'launch', label: 'Target Link URI (Launch URL)', val: ltiConfig?.target_link_uri || '/api/lti/launch' },
                    { key: 'jwks', label: 'Public Keyset URL (JWKS)', val: ltiConfig?.jwks_uri || '/api/lti/jwks' },
                    { key: 'ags', label: 'Grade Passback (AGS Endpoint)', val: ltiConfig?.ags_endpoint || '/api/lti/grades' },
                  ].map((row) => (
                    <div key={row.key} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-slate-400 uppercase">{row.label}</div>
                        <div className="text-xs font-mono text-emerald-300 truncate">{row.val}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(row.key, row.val)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        {copiedKey === row.key ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === row.key ? 'Copié' : 'Copier'}</span>
                      </button>
                    </div>
                  ))}
                </div>

                <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
                  <h4 className="text-xs font-black uppercase text-amber-400">
                    Enregistrer une Plateforme Partenaire (Moodle / Canvas)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newPlatformName}
                      onChange={(e) => setNewPlatformName(e.target.value)}
                      placeholder="Nom (ex: Moodle UCAO)"
                      className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none"
                    />
                    <input
                      type="url"
                      value={newPlatformIssuer}
                      onChange={(e) => setNewPlatformIssuer(e.target.value)}
                      placeholder="Issuer URL (https://moodle...)"
                      className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none font-mono"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newPlatformClientId}
                        onChange={(e) => setNewPlatformClientId(e.target.value)}
                        placeholder="Client ID"
                        className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none font-mono"
                      />
                      <button
                        type="button"
                        onClick={handleAddLtiPlatform}
                        className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ajouter</span>
                      </button>
                    </div>
                  </div>
                  {ltiPlatforms.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {ltiPlatforms.map((p) => (
                        <div key={p.id} className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-bold text-white">{p.name}</span>{' '}
                            <span className="text-slate-400 font-mono text-[11px]">({p.issuer})</span>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono text-[10px]">
                            client_id: {p.client_id}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ScormPlayerModal
        isOpen={isScormPlayerOpen}
        onClose={() => {
          setIsScormPlayerOpen(false);
          fetchScormSessions();
          fetchXapi();
        }}
        courseId={courseId}
        studentId={studentId}
        entryUrl={scormUrl}
        scormVersion={scormVersion}
        title={`Lecteur SCORM ${scormVersion}`}
      />
    </>
  );
};
