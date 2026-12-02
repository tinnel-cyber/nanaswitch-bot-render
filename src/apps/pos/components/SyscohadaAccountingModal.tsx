import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  BookOpen,
  Lock,
  CheckCircle2,
  ShieldCheck,
  FileSpreadsheet,
  Plus,
  Scale,
  TrendingUp,
  ListTree,
  AlertCircle
} from 'lucide-react';
import {
  getSyscohadaLedger,
  getSyscohadaZReports,
  getFullSyscohadaPlan,
  addCustomSyscohadaAccount,
  recordManualSyscohadaEntry,
  computeSyscohadaBalance,
  computeSyscohadaSummary,
  generateSealedZReport,
  downloadSyscohadaCsv,
  syncSyscohadaFromServer,
  SYSCOHADA_JOURNAL_LABELS,
  SyscohadaJournalCode,
  SyscohadaJournalEntry,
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
  const [tab, setTab] = useState<'JOURNAL' | 'BALANCE' | 'RESULTAT' | 'PLAN' | 'Z_REPORTS'>('JOURNAL');
  const [ledger, setLedger] = useState<SyscohadaJournalEntry[]>(() => getSyscohadaLedger(storeId));
  const [plan, setPlan] = useState(() => getFullSyscohadaPlan(storeId));
  const [zReports, setZReports] = useState<SyscohadaZClosureReport[]>(() => getSyscohadaZReports(storeId));
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [isSealing, setIsSealing] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLedger(getSyscohadaLedger(storeId));
    setPlan(getFullSyscohadaPlan(storeId));
    setZReports(getSyscohadaZReports(storeId));

    syncSyscohadaFromServer(storeId)
      .then((synced) => {
        if (!active) return;
        setLedger(synced.ledger);
        setPlan(synced.plan);
        setZReports(synced.zReports);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isOpen, storeId]);

  // Saisie d'écriture manuelle façon Sage 100
  const [journalFilter, setJournalFilter] = useState<string>('ALL');
  const [manualJournal, setManualJournal] = useState<SyscohadaJournalCode>('AC');
  const [manualDebit, setManualDebit] = useState<string>('601');
  const [manualCredit, setManualCredit] = useState<string>('571');
  const [manualLabel, setManualLabel] = useState<string>('');
  const [manualAmount, setManualAmount] = useState<string>('');

  // Nouveau sous-compte SYSCOHADA
  const [newAccCode, setNewAccCode] = useState<string>('');
  const [newAccLabel, setNewAccLabel] = useState<string>('');
  const [newAccClass, setNewAccClass] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8>(6);

  const summary = useMemo(() => computeSyscohadaSummary(ledger), [ledger]);
  const balanceRows = useMemo(() => computeSyscohadaBalance(ledger, storeId), [ledger, storeId]);
  const filteredLedger = useMemo(
    () => (journalFilter === 'ALL' ? ledger : ledger.filter((e) => (e.journalCode || 'VE') === journalFilter)),
    [ledger, journalFilter]
  );

  if (!isOpen) return null;

  const handleManualEntry = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const next = recordManualSyscohadaEntry({
        storeId,
        journalCode: manualJournal,
        reference: `${manualJournal}-${Date.now().toString(36).toUpperCase().slice(-5)}`,
        label: manualLabel || `Écriture ${manualJournal}`,
        debitAccount: manualDebit,
        creditAccount: manualCredit,
        amount: Number(manualAmount),
      });
      playValidationBeep();
      setLedger(next);
      setManualLabel('');
      setManualAmount('');
      setNotice({ ok: true, text: `Écriture ${manualJournal} enregistrée en partie double (${manualDebit} → ${manualCredit}).` });
    } catch (err: any) {
      setNotice({ ok: false, text: err?.message || 'Erreur lors de la saisie.' });
    }
  };

  const handleAddPlanAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccCode.trim() || !newAccLabel.trim()) return;
    playValidationBeep();
    const nature =
      newAccClass === 6 ? 'CHARGE' : newAccClass === 7 ? 'PRODUIT' : newAccClass === 1 || newAccClass === 4 ? 'PASSIF' : 'ACTIF';
    const nextPlan = addCustomSyscohadaAccount(storeId, {
      code: newAccCode.trim(),
      label: newAccLabel.trim(),
      accountClass: newAccClass,
      nature,
    });
    setPlan(nextPlan);
    setNewAccCode('');
    setNewAccLabel('');
    setNotice({ ok: true, text: `Compte ${newAccCode.trim()} ajouté au Plan SYSCOHADA.` });
  };

  const handleGenerateZ = async () => {
    setIsSealing(true);
    setNotice(null);
    try {
      const report = await generateSealedZReport(storeId);
      playValidationBeep();
      setZReports((prev) => [report, ...prev]);
      setTab('Z_REPORTS');
      setNotice({ ok: true, text: `Clôture ${report.zNumber} scellée (SHA-256 : ${report.sha256Seal.slice(0, 14)}...)` });
    } finally {
      setIsSealing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-6xl bg-[#0d1527] border border-emerald-500/40 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black text-white truncate">
                  Comptabilité SYSCOHADA Révisé (Style Sage 100) — {storeName}
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  {summary.isBalanced ? 'Partie Double Équilibrée' : 'À vérifier'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Plan Comptable Classes 1 à 8 • Journaux VE/AC/BQ/CA/OD • Balance &amp; Compte de Résultat • Clôture Z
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
          {notice && (
            <div
              className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                notice.ok
                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
              }`}
            >
              {notice.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{notice.text}</span>
            </div>
          )}

          {/* KPI Comptes SYSCOHADA */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-slate-400">571 • Caisse</div>
              <div className="text-sm font-black text-emerald-300 mt-1">{formatCFA(summary.cash571)}</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-slate-400">521 • Mobile Money</div>
              <div className="text-sm font-black text-blue-300 mt-1">{formatCFA(summary.bank521)}</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-slate-400">701 • Produits (Cl.7)</div>
              <div className="text-sm font-black text-white mt-1">{formatCFA(summary.totalProduits7)}</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-slate-400">6xx • Charges (Cl.6)</div>
              <div className="text-sm font-black text-rose-300 mt-1">{formatCFA(summary.totalCharges6)}</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-bold text-slate-400">4431 • TVA Collectée</div>
              <div className="text-sm font-black text-purple-300 mt-1">{formatCFA(summary.tva4431)}</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-900 border border-emerald-500/30">
              <div className="text-[10px] font-bold text-slate-400">131 • Résultat Net</div>
              <div className={`text-sm font-black mt-1 ${summary.netResult >= 0 ? 'text-emerald-300' : 'text-rose-400'}`}>
                {formatCFA(summary.netResult)}
              </div>
            </div>
          </div>

          {/* Onglets Sage 100 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center flex-wrap bg-slate-900 rounded-xl p-0.5 border border-slate-800 gap-0.5">
              {[
                { id: 'JOURNAL', label: `Journaux (${ledger.length})`, icon: BookOpen },
                { id: 'BALANCE', label: 'Balance Générale', icon: Scale },
                { id: 'RESULTAT', label: 'Compte de Résultat', icon: TrendingUp },
                { id: 'PLAN', label: `Plan SYSCOHADA (${plan.length})`, icon: ListTree },
                { id: 'Z_REPORTS', label: `Clôtures Z (${zReports.length})`, icon: Lock },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setTab(item.id as any);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      tab === item.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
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
                <span>Export Sage 100 (CSV)</span>
              </button>
              <button
                type="button"
                onClick={handleGenerateZ}
                disabled={isSealing || ledger.length === 0}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-lg"
              >
                <Lock className="w-4 h-4" />
                <span>Clôture Z</span>
              </button>
            </div>
          </div>

          {tab === 'JOURNAL' && (
            <div className="space-y-3">
              {/* Saisie d'écriture manuelle façon Sage 100 */}
              <form
                onSubmit={handleManualEntry}
                className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end text-xs"
              >
                <div className="sm:col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-1">Journal</label>
                  <select
                    value={manualJournal}
                    onChange={(e) => setManualJournal(e.target.value as SyscohadaJournalCode)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white font-bold"
                  >
                    {Object.entries(SYSCOHADA_JOURNAL_LABELS).map(([code, lbl]) => (
                      <option key={code} value={code}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[10px] text-slate-400 mb-1">Compte Débit</label>
                  <select
                    value={manualDebit}
                    onChange={(e) => setManualDebit(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white"
                  >
                    {plan.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} — {a.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[10px] text-slate-400 mb-1">Compte Crédit</label>
                  <select
                    value={manualCredit}
                    onChange={(e) => setManualCredit(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white"
                  >
                    {plan.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} — {a.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-1">Libellé</label>
                  <input
                    type="text"
                    value={manualLabel}
                    onChange={(e) => setManualLabel(e.target.value)}
                    placeholder="Ex: Achat stock / Loyer"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center gap-1.5">
                  <div className="flex-1">
                    <label className="block text-[10px] text-slate-400 mb-1">Montant (F)</label>
                    <input
                      type="number"
                      min={1}
                      value={manualAmount}
                      onChange={(e) => setManualAmount(e.target.value)}
                      placeholder="15000"
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    className="mt-4 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center gap-1 cursor-pointer"
                    title="Enregistrer l'écriture comptable"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>OK</span>
                  </button>
                </div>
              </form>

              <div className="flex items-center gap-1.5 flex-wrap">
                {['ALL', 'VE', 'AC', 'BQ', 'CA', 'OD'].map((j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => setJournalFilter(j)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      journalFilter === j
                        ? 'bg-blue-600/30 border-blue-500 text-blue-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {j === 'ALL' ? 'Tous les journaux' : j}
                  </button>
                ))}
              </div>

              {filteredLedger.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 bg-slate-900/50 rounded-2xl border border-slate-800">
                  Aucune écriture dans ce journal. Les ventes POS ou vos saisies ci-dessus apparaissent ici automatiquement.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/80">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900 text-slate-400 uppercase text-[10px]">
                      <tr>
                        <th className="px-3 py-2.5">Journal</th>
                        <th className="px-3 py-2.5">Date</th>
                        <th className="px-3 py-2.5">Compte</th>
                        <th className="px-3 py-2.5">Libellé</th>
                        <th className="px-3 py-2.5 text-right">Débit</th>
                        <th className="px-3 py-2.5 text-right">Crédit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {filteredLedger.slice(0, 150).map((row) => (
                        <tr key={row.id} className="hover:bg-slate-900/60">
                          <td className="px-3 py-2 font-mono font-bold text-blue-300">{row.journalCode || 'VE'}</td>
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
              )}
            </div>
          )}

          {tab === 'BALANCE' && (
            <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950/80">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900 text-slate-400 uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">Compte</th>
                    <th className="px-3 py-2.5">Intitulé</th>
                    <th className="px-3 py-2.5 text-right">Total Débit</th>
                    <th className="px-3 py-2.5 text-right">Total Crédit</th>
                    <th className="px-3 py-2.5 text-right">Solde Débiteur</th>
                    <th className="px-3 py-2.5 text-right">Solde Créditeur</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {balanceRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-slate-400">
                        Balance vide — enregistrez une vente ou une écriture pour générer la Balance Générale.
                      </td>
                    </tr>
                  ) : (
                    balanceRows.map((b) => (
                      <tr key={b.accountCode} className="hover:bg-slate-900/60">
                        <td className="px-3 py-2 font-mono font-bold text-emerald-300">{b.accountCode}</td>
                        <td className="px-3 py-2 text-slate-200">{b.accountLabel}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatCFA(b.totalDebit)}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatCFA(b.totalCredit)}</td>
                        <td className="px-3 py-2 text-right font-mono text-white font-bold">
                          {b.soldeDebiteur > 0 ? formatCFA(b.soldeDebiteur) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-blue-300 font-bold">
                          {b.soldeCrediteur > 0 ? formatCFA(b.soldeCrediteur) : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'RESULTAT' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-900 border border-rose-500/30 space-y-2">
                <div className="text-xs font-black uppercase text-rose-300">Charges (Classe 6)</div>
                {balanceRows.filter((b) => b.accountClass === 6).length === 0 ? (
                  <p className="text-xs text-slate-500">Aucune charge saisie (ex: achats 601, loyers 622, pub 627).</p>
                ) : (
                  balanceRows
                    .filter((b) => b.accountClass === 6)
                    .map((b) => (
                      <div key={b.accountCode} className="flex justify-between text-xs border-b border-slate-800 pb-1">
                        <span>{b.accountCode} • {b.accountLabel}</span>
                        <span className="font-mono font-bold text-rose-300">{formatCFA(b.soldeDebiteur)}</span>
                      </div>
                    ))
                )}
                <div className="pt-2 flex justify-between text-sm font-black text-white">
                  <span>TOTAL CHARGES</span>
                  <span className="text-rose-300">{formatCFA(summary.totalCharges6)}</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900 border border-emerald-500/30 space-y-2">
                <div className="text-xs font-black uppercase text-emerald-300">Produits (Classe 7)</div>
                {balanceRows.filter((b) => b.accountClass === 7).length === 0 ? (
                  <p className="text-xs text-slate-500">Aucun produit enregistré.</p>
                ) : (
                  balanceRows
                    .filter((b) => b.accountClass === 7)
                    .map((b) => (
                      <div key={b.accountCode} className="flex justify-between text-xs border-b border-slate-800 pb-1">
                        <span>{b.accountCode} • {b.accountLabel}</span>
                        <span className="font-mono font-bold text-emerald-300">{formatCFA(b.soldeCrediteur)}</span>
                      </div>
                    ))
                )}
                <div className="pt-2 flex justify-between text-sm font-black text-white">
                  <span>TOTAL PRODUITS</span>
                  <span className="text-emerald-300">{formatCFA(summary.totalProduits7)}</span>
                </div>
                <div className="pt-2 border-t border-slate-700 flex justify-between text-base font-black">
                  <span>RÉSULTAT NET (Bénéfice / Perte)</span>
                  <span className={summary.netResult >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                    {formatCFA(summary.netResult)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {tab === 'PLAN' && (
            <div className="space-y-3">
              <form onSubmit={handleAddPlanAccount} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-end gap-2 text-xs">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Classe</label>
                  <select
                    value={newAccClass}
                    onChange={(e) => setNewAccClass(Number(e.target.value) as any)}
                    className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((c) => (
                      <option key={c} value={c}>Classe {c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">N° Compte</label>
                  <input
                    type="text"
                    value={newAccCode}
                    onChange={(e) => setNewAccCode(e.target.value)}
                    placeholder="ex: 6011"
                    className="w-28 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono"
                  />
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-[10px] text-slate-400 mb-1">Intitulé du sous-compte</label>
                  <input
                    type="text"
                    value={newAccLabel}
                    onChange={(e) => setNewAccLabel(e.target.value)}
                    placeholder="ex: Achats marchandises importées"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter au Plan</span>
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[340px] overflow-y-auto">
                {plan.map((acc) => (
                  <div key={acc.code} className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-black text-emerald-300 mr-2">{acc.code}</span>
                      <span className="text-slate-200 truncate">{acc.label}</span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] text-slate-400 shrink-0">
                      Cl.{acc.accountClass}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'Z_REPORTS' && (
            zReports.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 bg-slate-900/50 rounded-2xl border border-slate-800">
                Aucune clôture Z effectuée. Cliquez sur « Clôture Z » en fin de journée.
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
            )
          )}
        </div>
      </div>
    </div>
  );
};
