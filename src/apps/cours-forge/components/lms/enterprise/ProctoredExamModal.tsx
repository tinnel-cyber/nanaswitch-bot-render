import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  ShieldAlert,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Award,
  Lock,
} from 'lucide-react';

export interface ProctoredQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
}

export interface ProctoredExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseId?: string;
  lessonId?: string;
  studentId?: string;
  studentName?: string;
  title?: string;
  durationMinutes?: number;
  questions?: ProctoredQuestion[];
  onExamSubmitted?: (result: { passed: boolean; scoreRaw: number; flagged: boolean }) => void;
}

const DEFAULT_QUESTION_BANK: ProctoredQuestion[] = [
  {
    id: 'q1',
    question: 'Quel protocole permet de connecter Moodle ou Canvas en SSO avec synchronisation des notes ?',
    options: ['FTP', 'LTI 1.3', 'SMTP', 'WebRTC'],
    correctIndex: 1,
  },
  {
    id: 'q2',
    question: 'Dans le standard xAPI, quelle structure décrit une trace d’apprentissage ?',
    options: [
      'Acteur + Verbe + Objet',
      'Table + Colonne + Ligne',
      'Header + Body + Footer',
      'DNS + IP + Port',
    ],
    correctIndex: 0,
  },
  {
    id: 'q3',
    question: 'Quel objet global est exposé par un LMS compatible SCORM 1.2 ?',
    options: ['window.SCORM_DB', 'window.API', 'window.LMS_SOCKET', 'window.XAPI'],
    correctIndex: 1,
  },
  {
    id: 'q4',
    question: 'Quel avantage principal offre Amazon CloudFront devant S3 pour les cours premium ?',
    options: [
      'Mise en cache CDN mondiale et diffusion rapide',
      'Suppression automatique des vidéos après 24h',
      'Conversion en audio uniquement',
      'Remplacement du navigateur',
    ],
    correctIndex: 0,
  },
  {
    id: 'q5',
    question: 'Pourquoi le mode hors-ligne (Cache API / PWA) est-il stratégique en Afrique ?',
    options: [
      'Il augmente la consommation de data',
      'Il permet d’étudier sans connexion après téléchargement en Wi-Fi',
      'Il désactive les quiz',
      'Il nécessite un câble Ethernet',
    ],
    correctIndex: 1,
  },
];

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const ProctoredExamModal: React.FC<ProctoredExamModalProps> = ({
  isOpen,
  onClose,
  courseId = 'course-default',
  lessonId = 'final-exam',
  studentId = 'student-default',
  studentName = 'Apprenant',
  title = 'Examen Certifiant Surveillé (Anti-Triche)',
  durationMinutes = 10,
  questions = DEFAULT_QUESTION_BANK,
  onExamSubmitted,
}) => {
  const randomizedQuestions = useMemo(
    () => (isOpen ? shuffleArray(questions) : []),
    [isOpen, questions]
  );

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(durationMinutes * 60);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [fullscreenExits, setFullscreenExits] = useState(0);
  const [result, setResult] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setAnswers({});
    setSecondsLeft(durationMinutes * 60);
    setTabSwitches(0);
    setFullscreenExits(0);
    setResult(null);

    const onVisibility = () => {
      if (document.hidden) {
        setTabSwitches((c) => c + 1);
      }
    };
    const onBlur = () => {
      setTabSwitches((c) => c + 1);
    };
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setFullscreenExits((c) => c + 1);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [isOpen, durationMinutes]);

  const handleSubmit = async () => {
    if (submitting || result) return;
    setSubmitting(true);
    let correct = 0;
    randomizedQuestions.forEach((q) => {
      if (answers[q.id] === q.correctIndex) correct++;
    });
    const scoreRaw = randomizedQuestions.length
      ? Math.round((correct / randomizedQuestions.length) * 100)
      : 0;
    const passed = scoreRaw >= 70;
    const timeSpentSec = Math.max(1, durationMinutes * 60 - secondsLeft);

    try {
      const r = await fetch('/api/lms/exams/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId,
          lessonId,
          studentId,
          studentName,
          scoreRaw,
          scoreMax: 100,
          passed,
          tabSwitchCount: tabSwitches,
          fullscreenExits,
          timeSpentSec,
        }),
      });
      const data = await r.json();
      setResult(data?.attempt || { score_raw: scoreRaw, passed, flagged: tabSwitches >= 3 });
      onExamSubmitted?.({
        passed: Boolean(data?.attempt?.passed ?? passed),
        scoreRaw,
        flagged: Boolean(data?.attempt?.flagged ?? tabSwitches >= 3),
      });
    } catch {
      setResult({ score_raw: scoreRaw, passed, flagged: tabSwitches >= 3 });
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!isOpen || result) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isOpen, result]);

  if (!isOpen) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-[170] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 select-none"
      onCopy={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="w-full max-w-3xl max-h-[88vh] bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/90 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-sm font-black text-white">{title}</h3>
              <p className="text-[11px] text-slate-400">
                Questions aléatoires • Copie désactivée • Surveillance onglet active
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-xl bg-slate-800 text-xs font-mono font-black text-amber-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {mins}:{secs}
            </span>
            <span
              className={`px-3 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1.5 ${
                tabSwitches >= 3
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Sorties onglet : {tabSwitches}/3
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {result ? (
            <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 text-center space-y-3">
              {result.flagged ? (
                <AlertTriangle className="w-12 h-12 text-rose-400 mx-auto" />
              ) : result.passed ? (
                <Award className="w-12 h-12 text-emerald-400 mx-auto" />
              ) : (
                <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto" />
              )}
              <h4 className="text-xl font-black text-white">
                {result.flagged
                  ? 'Tentative signalée par l’anti-triche'
                  : result.passed
                    ? 'Examen Réussi !'
                    : 'Score insuffisant (< 70%)'}
              </h4>
              <p className="text-sm text-slate-300">
                Score obtenu : <strong className="text-amber-300">{result.score_raw}/100</strong> • Sorties d’onglet :{' '}
                <strong>{tabSwitches}</strong>
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-black cursor-pointer"
              >
                Fermer
              </button>
            </div>
          ) : (
            randomizedQuestions.map((q, qIdx) => (
              <div key={q.id} className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
                <div className="text-xs font-black text-white">
                  <span className="text-amber-400 mr-1.5">Q{qIdx + 1}.</span>
                  {q.question}
                </div>
                <div className="space-y-2">
                  {q.options.map((opt, oIdx) => {
                    const selected = answers[q.id] === oIdx;
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition ${
                          selected
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <CheckCircle2 className={`w-4 h-4 shrink-0 ${selected ? 'text-amber-400' : 'text-slate-600'}`} />
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {!result && (
          <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              {Object.keys(answers).length} / {randomizedQuestions.length} réponses sélectionnées
            </span>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Validation...' : 'Soumettre l’examen'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
