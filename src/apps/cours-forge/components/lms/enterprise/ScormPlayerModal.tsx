import React, { useEffect, useRef, useState } from 'react';
import { X, ShieldCheck, Activity, CheckCircle2, Play, RotateCcw } from 'lucide-react';

export interface ScormPlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseId?: string;
  lessonId?: string;
  studentId?: string;
  title?: string;
  entryUrl?: string;
  scormVersion?: '1.2' | '2004';
  onCompleted?: (score: number | null) => void;
}

const DEMO_SCORM_HTML = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: Inter, system-ui, sans-serif; background: #0f172a; color: #f8fafc; margin: 0; padding: 32px; display: flex; align-items: center; justify-content: center; min-height: 100vh; box-sizing: border-box; }
    .card { max-width: 540px; width: 100%; background: #1e293b; border: 1px solid #334155; border-radius: 20px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.4); }
    h1 { font-size: 20px; margin: 0 0 8px; color: #fbbf24; }
    p { font-size: 13px; color: #cbd5e1; line-height: 1.6; }
    .btns { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
    button { border: none; border-radius: 10px; padding: 10px 16px; font-weight: 700; font-size: 12px; cursor: pointer; }
    .btn-primary { background: #f59e0b; color: #0f172a; }
    .btn-green { background: #10b981; color: #0f172a; }
    .log { margin-top: 16px; background: #020617; border: 1px solid #1e293b; border-radius: 10px; padding: 12px; font-family: monospace; font-size: 11px; color: #34d399; min-height: 54px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>📦 Module SCORM 1.2 Interactif (Test Runtime)</h1>
    <p>Ce module communique directement avec <code>window.parent.API</code> (SCORM 1.2) exposé par <strong>NaNa Académie / Cours-Forge</strong> et déclenche automatiquement le pont <strong>xAPI LRS</strong>.</p>
    <div class="btns">
      <button class="btn-primary" onclick="sendScore(92)">Envoyer Score 92/100</button>
      <button class="btn-green" onclick="completeModule()">Valider &amp; Terminer (passed)</button>
    </div>
    <div class="log" id="log">Initialisation SCORM en attente...</div>
  </div>
  <script>
    const api = window.parent.API || window.API;
    const logEl = document.getElementById('log');
    function log(msg) { logEl.textContent = msg; }
    if (api) {
      api.LMSInitialize('');
      log('✅ LMSInitialize("") réussi — Session SCORM 1.2 active.');
    } else {
      log('⚠️ API SCORM non détectée sur window.parent.');
    }
    function sendScore(val) {
      if (!api) return;
      api.LMSSetValue('cmi.core.score.raw', String(val));
      api.LMSSetValue('cmi.core.score.max', '100');
      api.LMSCommit('');
      log('📊 Score ' + val + '/100 envoyé via LMSSetValue + LMSCommit.');
    }
    function completeModule() {
      if (!api) return;
      api.LMSSetValue('cmi.core.score.raw', '95');
      api.LMSSetValue('cmi.core.lesson_status', 'passed');
      api.LMSCommit('');
      api.LMSFinish('');
      log('🏆 Module validé (passed, 95/100) + événement xAPI généré !');
    }
  </script>
</body>
</html>`;

export const ScormPlayerModal: React.FC<ScormPlayerModalProps> = ({
  isOpen,
  onClose,
  courseId = 'course-default',
  lessonId = 'scorm-1',
  studentId = 'student-default',
  title = 'Lecteur SCORM 1.2 / 2004',
  entryUrl = '',
  scormVersion = '1.2',
  onCompleted,
}) => {
  const cmiRef = useRef<Record<string, string>>({
    'cmi.core.student_id': studentId,
    'cmi.core.lesson_status': 'incomplete',
    'cmi.completion_status': 'incomplete',
  });
  const [status, setStatus] = useState<string>('incomplete');
  const [score, setScore] = useState<string>('—');
  const [lastEvent, setLastEvent] = useState<string>('En attente du module SCORM...');
  const [iframeKey, setIframeKey] = useState(0);

  useEffect(() => {
    if (!isOpen) return;

    fetch('/api/lms/scorm/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId, lessonId, studentId, scormVersion, entryUrl }),
    }).catch(() => {});

    const commitToServer = () => {
      const currentStatus =
        cmiRef.current['cmi.core.lesson_status'] ||
        cmiRef.current['cmi.completion_status'] ||
        'incomplete';
      const currentScore =
        cmiRef.current['cmi.core.score.raw'] ?? cmiRef.current['cmi.score.raw'] ?? '';
      setStatus(currentStatus);
      if (currentScore !== '') setScore(`${currentScore}/100`);

      fetch('/api/lms/scorm/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId, lessonId, studentId, cmi: cmiRef.current }),
      }).catch(() => {});

      if ((currentStatus === 'completed' || currentStatus === 'passed') && onCompleted) {
        onCompleted(currentScore !== '' ? Number(currentScore) : null);
      }
    };

    // SCORM 1.2 API
    (window as any).API = {
      LMSInitialize: () => {
        setLastEvent('LMSInitialize()');
        return 'true';
      },
      LMSFinish: () => {
        setLastEvent('LMSFinish()');
        commitToServer();
        return 'true';
      },
      LMSGetValue: (key: string) => cmiRef.current[key] ?? '',
      LMSSetValue: (key: string, val: string) => {
        cmiRef.current[key] = String(val);
        setLastEvent(`LMSSetValue(${key}, ${val})`);
        if (key === 'cmi.core.lesson_status') setStatus(String(val));
        if (key === 'cmi.core.score.raw') setScore(`${val}/100`);
        return 'true';
      },
      LMSCommit: () => {
        setLastEvent('LMSCommit()');
        commitToServer();
        return 'true';
      },
      LMSGetLastError: () => '0',
      LMSGetErrorString: () => 'No error',
      LMSGetDiagnostic: () => '',
    };

    // SCORM 2004 API
    (window as any).API_1484_11 = {
      Initialize: () => {
        setLastEvent('Initialize() [2004]');
        return 'true';
      },
      Terminate: () => {
        setLastEvent('Terminate() [2004]');
        commitToServer();
        return 'true';
      },
      GetValue: (key: string) => cmiRef.current[key] ?? '',
      SetValue: (key: string, val: string) => {
        cmiRef.current[key] = String(val);
        setLastEvent(`SetValue(${key}, ${val})`);
        if (key === 'cmi.completion_status' || key === 'cmi.success_status') setStatus(String(val));
        if (key === 'cmi.score.raw') setScore(`${val}/100`);
        return 'true';
      },
      Commit: () => {
        setLastEvent('Commit() [2004]');
        commitToServer();
        return 'true';
      },
      GetLastError: () => '0',
      GetErrorString: () => 'No error',
      GetDiagnostic: () => '',
    };

    return () => {
      delete (window as any).API;
      delete (window as any).API_1484_11;
    };
  }, [isOpen, courseId, lessonId, studentId, scormVersion, entryUrl, onCompleted]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[160] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-4xl h-[82vh] bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-950/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-sm font-black text-white">{title}</h3>
              <p className="text-[11px] text-slate-400">
                Standard SCORM {scormVersion} • Télémétrie temps réel vers LRS
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              Statut : <strong className="text-amber-300">{status}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
              Score : <strong className="text-emerald-300">{score}</strong>
            </span>
            <button
              type="button"
              onClick={() => setIframeKey((k) => k + 1)}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              title="Recharger le module"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-950 relative">
          {entryUrl ? (
            <iframe
              key={iframeKey}
              src={entryUrl}
              title={title}
              className="w-full h-full border-0"
              allow="autoplay; fullscreen"
            />
          ) : (
            <iframe
              key={iframeKey}
              srcDoc={DEMO_SCORM_HTML}
              title={title}
              className="w-full h-full border-0"
            />
          )}
        </div>

        <div className="px-5 py-2.5 border-t border-slate-800 bg-slate-950 text-[11px] font-mono text-emerald-400 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Play className="w-3 h-3" /> {lastEvent}
          </span>
          <span className="text-slate-500">window.API (1.2) + window.API_1484_11 (2004) actifs</span>
        </div>
      </div>
    </div>
  );
};
