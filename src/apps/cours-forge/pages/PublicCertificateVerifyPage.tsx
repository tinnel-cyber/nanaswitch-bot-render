import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, XCircle, ShieldCheck, ArrowLeft, Loader2 } from 'lucide-react';

export interface PublicCertificateVerifyPageProps {
  certId: string;
  onBack?: () => void;
}

export const PublicCertificateVerifyPage: React.FC<PublicCertificateVerifyPageProps> = ({
  certId,
  onBack,
}) => {
  const [loading, setLoading] = useState(true);
  const [valid, setValid] = useState(false);
  const [cert, setCert] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    const verify = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/lms/certificates/verify/${encodeURIComponent(certId)}`);
        const data = await res.json();
        if (!active) return;
        if (res.ok && data?.valid && data?.certificate) {
          setValid(true);
          setCert(data.certificate);
        } else {
          setValid(false);
          setErrorMsg(data?.error || 'Certificat non reconnu ou révoqué.');
        }
      } catch {
        if (active) {
          setValid(false);
          setErrorMsg('Impossible de joindre le registre officiel de vérification.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    if (certId) verify();
    return () => {
      active = false;
    };
  }, [certId]);

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-amber-400">
            <ShieldCheck className="w-4 h-4" />
            <span>Registre Officiel NaNa Académie</span>
          </div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Retour
            </button>
          )}
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center gap-3 text-slate-400 text-xs font-bold">
            <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
            <span>Vérification cryptographique du certificat {certId}...</span>
          </div>
        ) : valid && cert ? (
          <div className="space-y-5 text-center">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-black uppercase mb-2">
                Diplôme Authentique &amp; Vérifié
              </span>
              <h1 className="text-2xl font-black text-white">{cert.student_name}</h1>
              <p className="text-sm text-slate-300 mt-1">a complété avec succès la formation :</p>
              <p className="text-base font-extrabold text-amber-300 mt-1">{cert.course_title}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-left p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs">
              <div>
                <div className="text-[10px] text-slate-500 uppercase font-bold">N° de Série</div>
                <div className="font-mono font-bold text-white">{cert.cert_serial}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 uppercase font-bold">Score Final</div>
                <div className="font-mono font-bold text-emerald-400">{cert.score_percentage}%</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 uppercase font-bold">Formateur / Organisme</div>
                <div className="font-bold text-slate-200">{cert.instructor_name}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 uppercase font-bold">Empreinte SHA-256</div>
                <div className="font-mono text-amber-300">{cert.verification_hash}</div>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-amber-400" />
              <span>Délivré le {new Date(cert.issued_at).toLocaleDateString('fr-FR')}</span>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center space-y-3">
            <XCircle className="w-14 h-14 text-rose-400 mx-auto" />
            <h2 className="text-lg font-black text-white">Certificat Non Vérifié</h2>
            <p className="text-xs text-slate-400">{errorMsg}</p>
            <div className="text-[11px] font-mono text-slate-500">ID recherché : {certId}</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PublicCertificateVerifyPage;
