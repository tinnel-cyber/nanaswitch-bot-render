import React, { useState, useMemo } from 'react';
import {
  X,
  BookOpen,
  Download,
  Lock,
  CheckCircle2,
  ShieldCheck,
  FileSpreadsheet
} from 'lucide-react';
import {
  getSyscohadaLedger,
  getSyscohadaZReports,
  computeSyscohadaSummary,
  generateSealedZReport,
  downloadSyscohadaCsv,
  SyscohadaZClosureReport
} from '../../../services/syscohadaAccountingService';
import { formatCFA, playTapBeep, playValidationBeep } from '../../../utils/audio';

export interface SyscohadaAccountingModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeId?: string;
  storeName?: string;
}

export const SyscohadaAccountingModal: React.FC<SyscohadaAccountingModalProps> = ({
  isOpen,
  onClose,
  storeId = 'default',
  storeName = 'Boutique Nanasore',
}) => {
  const [tab, setTab] = useState<'JOURNAL' | 'Z_REPORTS'>('JOURNAL');
  const [zReports, setZReports] = useState<SyscohadaZClosureReport[]>(() => getSyscohadaZReports(storeId));
  const [zNotice, setZNotice] = useState<string | null>(null);
  const [isSealing, setIsSealing] = useState(false);

  const ledger = useMemo(() => (isOpen ? getSyscohadaLedger(storeId) : []), [isOpen, storeId]);
  const summary = useMemo(() => computeSyscohadaSummary(ledger), [ledger]);

  if (!isOpen) return null;

  const handleGenerateZ = async () => {
    setIsSealing(true);
    setZNotice(null);
    try {
      const report = await generateSealedZReport(storeId);
      playValidationBeep();
      setZReports((prev) => [report, ...prev]);
      setTab('Z_REPORTS');
      setZNotice(`Clôture ${report.zNumber} scellée (SHA-256 : ${report.sha256Seal.slice(0, 14)}...)`);
    } finally {
      setIsSealing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-5xl bg-[#0d1527] border border-emerald-500/40 rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black text-white truncate">
                  Comptabilité SYSCOHADA Révisé — {storeName}
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  {summary.isBalanced ? 'Partie Double Équilibrée' : 'À vérifier'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Plan comptable OHADA (571 Caisse • 521 Banque/MoMo • 411 Clients • 701 Ventes HT • 4431 TVA)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {zNotice && (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{zNotice}</span>
            </div>
          )}

          {/* KPI Comptes SYSCOHADA */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-slate-400">571 • Caisse Espèces</div>
              <div className="text-sm sm:text-base font-black text-emerald-300 mt-1">{formatCFA(summary.cash571)}</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-slate-400">521 • Mobile Money</div>
              <div className="text-sm sm:text-base font-black text-blue-300 mt-1">{formatCFA(summary.bank521)}</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-slate-400">411 • Créances Clients</div>
              <div className="text-sm sm:text-base font-black text-amber-300 mt-1">{formatCFA(summary.debt411)}</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-slate-400">701 • Ventes HT</div>
              <div className="text-sm sm:text-base font-black text-white mt-1">{formatCFA(summary.salesHt701)}</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-slate-400">4431 • TVA Collectée</div>
              <div className="text-sm sm:text-base font-black text-purple-300 mt-1">{formatCFA(summary.tva4431)}</div>
            </div>
          </div>

          {/* Barre actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center bg-slate-900 rounded-xl p-0.5 border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  setTab('JOURNAL');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  tab === 'JOURNAL' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Journal Comptable ({ledger.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  setTab('Z_REPORTS');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  tab === 'Z_REPORTS' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Clôtures Z Scellées ({zReports.length})
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  downloadSyscohadaCsv(storeId);
                }}
                disabled={ledger.length === 0}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>Exporter CSV (Excel/Sage)</span>
              </button>
              <button
                type="button"
                onClick={handleGenerateZ}
                disabled={isSealing || ledger.length === 0}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-lg"
              >
                <Lock className="w-4 h-4" />
                <span>Clôturer la Caisse (Ticket Z)</span>
              </button>
            </div>
          </div>

          {tab === 'JOURNAL' ? (
            ledger.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 bg-slate-900/50 rounded-2xl border border-slate-800">
                Aucune écriture comptable enregistrée pour l'instant. Les ventes POS génèrent automatiquement leurs écritures 571/521/411 → 701 + 4431 ici.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/80">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900 text-slate-400 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Compte</th>
                      <th className="px-3 py-2.5">Libellé</th>
                      <th className="px-3 py-2.5 text-right">Débit</th>
                      <th className="px-3 py-2.5 text-right">Crédit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {ledger.slice(0, 120).map((row) => (
                      <tr key={row.id} className="hover:bg-slate-900/60">
                        <td className="px-3 py-2 text-slate-400 font-mono text-[11px]">
                          {row.dateIso.slice(0, 16).replace('T', ' ')}
                        </td>
                        <td className="px-3 py-2 font-bold text-emerald-300">
                          {row.accountCode} <span className="text-slate-400 font-normal">• {row.accountLabel}</span>
                        </td>
                        <td className="px-3 py-2 text-slate-200">{row.label}</td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-white">
                          {row.debit > 0 ? formatCFA(row.debit) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-blue-300">
                          {row.credit > 0 ? formatCFA(row.credit) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : zReports.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 bg-slate-900/50 rounded-2xl border border-slate-800">
              Aucune clôture Z effectuée. Cliquez sur « Clôturer la Caisse (Ticket Z) » en fin de journée.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {zReports.map((z) => (
                <div key={z.zNumber} className="p-4 rounded-2xl bg-slate-900 border border-emerald-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-white">{z.zNumber}</span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {z.closedAt.slice(0, 19).replace('T', ' ')}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>Ventes : <strong>{z.salesCount}</strong></div>
                    <div>Total TTC : <strong className="text-emerald-300">{formatCFA(z.totalTtc)}</strong></div>
                    <div>HT (701) : <strong>{formatCFA(z.totalHt)}</strong></div>
                    <div>TVA (4431) : <strong>{formatCFA(z.totalTva)}</strong></div>
                    <div>Espèces (571) : <strong>{formatCFA(z.cashTotal)}</strong></div>
                    <div>Mobile Money (521) : <strong>{formatCFA(z.mobileMoneyTotal)}</strong></div>
                  </div>
                  <div className="pt-2 border-t border-slate-800 text-[10px] font-mono text-slate-400 truncate" title={z.sha256Seal}>
                    🔒 Sceau SHA-256 : {z.sha256Seal}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
