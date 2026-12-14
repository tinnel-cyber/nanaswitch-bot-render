/**
 * @file syscohadaAccountingService.ts
 * @description Moteur Comptable SYSCOHADA Révisé (façon Sage 100 OHADA / UEMOA) :
 * - Plan Comptable Général SYSCOHADA Révisé intégré (Classes 1 à 8 + sous-comptes personnalisables)
 * - Journaux comptables auxiliaires : VE (Ventes), AC (Achats), BQ (Banque/Mobile Money), CA (Caisse), OD (Opérations Diverses)
 * - Saisie d'écritures manuelles en partie double (Débit = Crédit) + écritures POS automatiques
 * - Balance Générale des Comptes & Compte de Résultat SYSCOHADA (Classe 7 - Classe 6)
 * - Clôture de Caisse Z scellée SHA-256 & Export CSV Sage 100 / Excel
 */

import type { ReceiptData } from '../utils/receiptGenerator';
import { fetchLiveApiWithFailover } from '../config/liveStreamConfig';

export type SyscohadaAccountCode = string;
export type SyscohadaJournalCode = 'VE' | 'AC' | 'BQ' | 'CA' | 'OD';

export interface SyscohadaPlanAccount {
  code: string;
  label: string;
  accountClass: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  nature: 'ACTIF' | 'PASSIF' | 'CHARGE' | 'PRODUIT';
  isCustom?: boolean;
}

export const SYSCOHADA_JOURNAL_LABELS: Record<SyscohadaJournalCode, string> = {
  VE: 'Journal des Ventes (VE)',
  AC: 'Journal des Achats (AC)',
  BQ: 'Banque & Mobile Money (BQ)',
  CA: 'Journal de Caisse (CA)',
  OD: 'Opérations Diverses (OD)',
};

export const SYSCOHADA_REVISED_PLAN: SyscohadaPlanAccount[] = [
  // Classe 1 — Ressources durables
  { code: '101', label: 'Capital social / Apport exploitant', accountClass: 1, nature: 'PASSIF' },
  { code: '121', label: 'Report à nouveau créditeur', accountClass: 1, nature: 'PASSIF' },
  { code: '131', label: 'Résultat net : Bénéfice', accountClass: 1, nature: 'PASSIF' },
  { code: '162', label: 'Emprunts et dettes financières', accountClass: 1, nature: 'PASSIF' },

  // Classe 2 — Actif immobilisé
  { code: '213', label: 'Logiciels et sites web', accountClass: 2, nature: 'ACTIF' },
  { code: '241', label: 'Matériel et outillage commercial', accountClass: 2, nature: 'ACTIF' },
  { code: '244', label: 'Matériel de bureau et informatique (POS/TPE)', accountClass: 2, nature: 'ACTIF' },
  { code: '284', label: 'Amortissements du matériel', accountClass: 2, nature: 'ACTIF' },

  // Classe 3 — Stocks
  { code: '311', label: 'Stocks de marchandises', accountClass: 3, nature: 'ACTIF' },
  { code: '321', label: 'Matières premières et fournitures', accountClass: 3, nature: 'ACTIF' },

  // Classe 4 — Comptes de tiers
  { code: '401', label: 'Fournisseurs, dettes en compte', accountClass: 4, nature: 'PASSIF' },
  { code: '411', label: 'Clients — Créances & Dettes', accountClass: 4, nature: 'ACTIF' },
  { code: '421', label: 'Personnel, rémunérations dues', accountClass: 4, nature: 'PASSIF' },
  { code: '431', label: 'Sécurité sociale (CNPS / CNSS)', accountClass: 4, nature: 'PASSIF' },
  { code: '441', label: 'État, impôts sur les bénéfices', accountClass: 4, nature: 'PASSIF' },
  { code: '4431', label: 'TVA facturée sur ventes', accountClass: 4, nature: 'PASSIF' },
  { code: '4452', label: 'TVA récupérable sur achats', accountClass: 4, nature: 'ACTIF' },

  // Classe 5 — Trésorerie
  { code: '512', label: 'Effets et cartes à encaisser', accountClass: 5, nature: 'ACTIF' },
  { code: '521', label: 'Banques & Mobile Money (Global)', accountClass: 5, nature: 'ACTIF' },
  { code: '5211', label: 'Wave Mobile Money', accountClass: 5, nature: 'ACTIF' },
  { code: '5212', label: 'Orange Money / MTN MoMo', accountClass: 5, nature: 'ACTIF' },
  { code: '571', label: 'Caisse Espèces (Boutique)', accountClass: 5, nature: 'ACTIF' },
  { code: '585', label: 'Virements de fonds internes', accountClass: 5, nature: 'ACTIF' },

  // Classe 6 — Charges des activités ordinaires
  { code: '601', label: 'Achats de marchandises', accountClass: 6, nature: 'CHARGE' },
  { code: '604', label: 'Achats stockés de matières et fournitures', accountClass: 6, nature: 'CHARGE' },
  { code: '611', label: 'Transports sur achats et livraisons', accountClass: 6, nature: 'CHARGE' },
  { code: '622', label: 'Locations et charges locatives (Loyer boutique)', accountClass: 6, nature: 'CHARGE' },
  { code: '627', label: 'Publicité, publications & marketing digital', accountClass: 6, nature: 'CHARGE' },
  { code: '628', label: 'Frais de télécommunications & Internet', accountClass: 6, nature: 'CHARGE' },
  { code: '631', label: 'Frais bancaires & commissions Mobile Money', accountClass: 6, nature: 'CHARGE' },
  { code: '661', label: 'Rémunérations directes versées au personnel', accountClass: 6, nature: 'CHARGE' },
  { code: '681', label: 'Dotations aux amortissements', accountClass: 6, nature: 'CHARGE' },

  // Classe 7 — Produits des activités ordinaires
  { code: '701', label: 'Ventes de marchandises', accountClass: 7, nature: 'PRODUIT' },
  { code: '706', label: 'Services vendus & Formations', accountClass: 7, nature: 'PRODUIT' },
  { code: '707', label: 'Produits accessoires (Frais livraison)', accountClass: 7, nature: 'PRODUIT' },
  { code: '771', label: 'Intérêts et revenus financiers', accountClass: 7, nature: 'PRODUIT' },

  // Classe 8 — HAO
  { code: '812', label: 'Valeurs comptables des cessions d’immobilisations', accountClass: 8, nature: 'CHARGE' },
  { code: '822', label: 'Produits des cessions d’immobilisations', accountClass: 8, nature: 'PRODUIT' },
];

export const SYSCOHADA_ACCOUNTS: Record<string, string> = Object.fromEntries(
  SYSCOHADA_REVISED_PLAN.map((a) => [a.code, a.label])
);

export interface SyscohadaJournalEntry {
  id: string;
  storeId: string;
  saleId: string;
  journalCode?: SyscohadaJournalCode;
  dateIso: string;
  accountCode: SyscohadaAccountCode;
  accountLabel: string;
  label: string;
  debit: number;
  credit: number;
  paymentMethod: string;
}

export interface SyscohadaZClosureReport {
  zNumber: string;
  storeId: string;
  closedAt: string;
  entriesCount: number;
  salesCount: number;
  totalTtc: number;
  totalHt: number;
  totalTva: number;
  cashTotal: number;
  mobileMoneyTotal: number;
  creditTotal: number;
  sha256Seal: string;
}

const LEDGER_KEY_PREFIX = 'nana_syscohada_ledger_v1_';
const Z_REPORTS_KEY_PREFIX = 'nana_syscohada_z_reports_v1_';
const CUSTOM_PLAN_KEY_PREFIX = 'nana_syscohada_custom_plan_v1_';

export function getCustomSyscohadaAccounts(storeId = 'default'): SyscohadaPlanAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${CUSTOM_PLAN_KEY_PREFIX}${storeId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [];
}

export function getFullSyscohadaPlan(storeId = 'default'): SyscohadaPlanAccount[] {
  const custom = getCustomSyscohadaAccounts(storeId);
  const map = new Map<string, SyscohadaPlanAccount>();
  for (const a of SYSCOHADA_REVISED_PLAN) map.set(a.code, a);
  for (const a of custom) map.set(a.code, { ...a, isCustom: true });
  return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
}

export function addCustomSyscohadaAccount(
  storeId: string,
  account: Omit<SyscohadaPlanAccount, 'isCustom'>
): SyscohadaPlanAccount[] {
  const cleanCode = String(account.code || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 10);
  if (!cleanCode || !account.label.trim()) return getFullSyscohadaPlan(storeId);
  const current = getCustomSyscohadaAccounts(storeId).filter((a) => a.code !== cleanCode);
  const next = [...current, { ...account, code: cleanCode, label: account.label.trim(), isCustom: true }];
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(`${CUSTOM_PLAN_KEY_PREFIX}${storeId}`, JSON.stringify(next));
    } catch {}
    void pushSyscohadaToServer(storeId);
  }
  return getFullSyscohadaPlan(storeId);
}

export function getSyscohadaLedger(storeId = 'default'): SyscohadaJournalEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${LEDGER_KEY_PREFIX}${storeId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [];
}

function saveSyscohadaLedger(storeId: string, entries: SyscohadaJournalEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${LEDGER_KEY_PREFIX}${storeId}`, JSON.stringify(entries.slice(0, 3000)));
  } catch {}
}

export function getSyscohadaZReports(storeId = 'default'): SyscohadaZClosureReport[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${Z_REPORTS_KEY_PREFIX}${storeId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [];
}

function applyMergedServerState(
  storeId: string,
  payload: {
    ledger?: SyscohadaJournalEntry[];
    customPlan?: SyscohadaPlanAccount[];
    zReports?: SyscohadaZClosureReport[];
  }
): void {
  if (typeof window === 'undefined') return;
  try {
    if (Array.isArray(payload.ledger)) {
      localStorage.setItem(`${LEDGER_KEY_PREFIX}${storeId}`, JSON.stringify(payload.ledger.slice(0, 3000)));
    }
    if (Array.isArray(payload.customPlan)) {
      localStorage.setItem(`${CUSTOM_PLAN_KEY_PREFIX}${storeId}`, JSON.stringify(payload.customPlan));
    }
    if (Array.isArray(payload.zReports)) {
      localStorage.setItem(`${Z_REPORTS_KEY_PREFIX}${storeId}`, JSON.stringify(payload.zReports.slice(0, 100)));
    }
  } catch {}
}

/**
 * Synchronise (bidirectionnellement avec fusion serveur) les écritures, le plan personnalisé et les clôtures Z.
 */
export async function pushSyscohadaToServer(storeId = 'default'): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const res = await fetchLiveApiWithFailover(
      '/api/accounting/syscohada/sync',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId,
          ledger: getSyscohadaLedger(storeId),
          customPlan: getCustomSyscohadaAccounts(storeId),
          zReports: getSyscohadaZReports(storeId),
        }),
      },
      { attachAuth: true, timeoutMs: 7000 }
    );
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.ok) {
      applyMergedServerState(storeId, data);
    }
  } catch {
    // Mode hors-ligne toléré : localStorage conserve les écritures jusqu'à la prochaine synchro
  }
}

export async function syncSyscohadaFromServer(storeId = 'default'): Promise<{
  ledger: SyscohadaJournalEntry[];
  plan: SyscohadaPlanAccount[];
  zReports: SyscohadaZClosureReport[];
}> {
  await pushSyscohadaToServer(storeId);
  return {
    ledger: getSyscohadaLedger(storeId),
    plan: getFullSyscohadaPlan(storeId),
    zReports: getSyscohadaZReports(storeId),
  };
}

/**
 * Saisie d'une écriture comptable manuelle façon Sage 100 (partie double équilibrée).
 */
export function recordManualSyscohadaEntry(params: {
  storeId: string;
  journalCode: SyscohadaJournalCode;
  reference: string;
  label: string;
  debitAccount: string;
  creditAccount: string;
  amount: number;
  dateIso?: string;
}): SyscohadaJournalEntry[] {
  const cleanAmount = Math.round(Number(params.amount) || 0);
  if (cleanAmount <= 0) throw new Error('Le montant doit être supérieur à 0.');
  if (params.debitAccount === params.creditAccount) {
    throw new Error('Le compte débité et le compte crédité doivent être différents.');
  }

  const plan = getFullSyscohadaPlan(params.storeId);
  const findLabel = (code: string) => plan.find((p) => p.code === code)?.label || `Compte ${code}`;
  const ref = String(params.reference || `OP-${Date.now().toString(36).toUpperCase()}`).trim();
  const dateIso = params.dateIso || new Date().toISOString();

  const newRows: SyscohadaJournalEntry[] = [
    {
      id: `${ref}_D_${Date.now()}`,
      storeId: params.storeId,
      saleId: ref,
      journalCode: params.journalCode,
      dateIso,
      accountCode: params.debitAccount,
      accountLabel: findLabel(params.debitAccount),
      label: params.label.trim() || `Écriture ${ref}`,
      debit: cleanAmount,
      credit: 0,
      paymentMethod: params.journalCode,
    },
    {
      id: `${ref}_C_${Date.now()}`,
      storeId: params.storeId,
      saleId: ref,
      journalCode: params.journalCode,
      dateIso,
      accountCode: params.creditAccount,
      accountLabel: findLabel(params.creditAccount),
      label: params.label.trim() || `Écriture ${ref}`,
      debit: 0,
      credit: cleanAmount,
      paymentMethod: params.journalCode,
    },
  ];

  const existing = getSyscohadaLedger(params.storeId);
  const next = [...newRows, ...existing];
  saveSyscohadaLedger(params.storeId, next);
  void pushSyscohadaToServer(params.storeId);
  return next;
}

/**
 * Enregistre une vente POS en écritures comptables SYSCOHADA équilibrées (Débit = Crédit).
 */
export function recordPosSaleInSyscohada(
  receipt: ReceiptData,
  storeId = 'default',
  tvaRatePct = 18
): SyscohadaJournalEntry[] {
  const existing = getSyscohadaLedger(storeId);
  if (existing.some((e) => e.saleId === receipt.saleId)) {
    return existing;
  }

  const totalTtc = Math.max(0, Math.round(Number(receipt.total) || 0));
  if (totalTtc <= 0) return existing;

  const rate = Math.max(0, Math.min(30, Number(tvaRatePct) || 0));
  const totalHt = rate > 0 ? Math.round(totalTtc / (1 + rate / 100)) : totalTtc;
  const totalTva = Math.max(0, totalTtc - totalHt);

  const method = String(receipt.paymentMethod || 'CASH').toUpperCase();
  const debitAccount: SyscohadaAccountCode =
    method === 'CASH' || method === 'ESPÈCES'
      ? '571'
      : method === 'DEBT' || method === 'CREDIT' || method === 'CRÉDIT'
        ? '411'
        : method === 'WAVE'
          ? '5211'
          : '521';

  const plan = getFullSyscohadaPlan(storeId);
  const findLabel = (code: string) => plan.find((p) => p.code === code)?.label || SYSCOHADA_ACCOUNTS[code] || `Compte ${code}`;

  const nowIso = new Date().toISOString();
  const baseLabel = `Vente POS ${receipt.saleId}`;
  const newRows: SyscohadaJournalEntry[] = [
    {
      id: `${receipt.saleId}_D_${debitAccount}`,
      storeId,
      saleId: receipt.saleId,
      journalCode: 'VE',
      dateIso: nowIso,
      accountCode: debitAccount,
      accountLabel: findLabel(debitAccount),
      label: `${baseLabel} (${method})`,
      debit: totalTtc,
      credit: 0,
      paymentMethod: method,
    },
    {
      id: `${receipt.saleId}_C_701`,
      storeId,
      saleId: receipt.saleId,
      journalCode: 'VE',
      dateIso: nowIso,
      accountCode: '701',
      accountLabel: findLabel('701'),
      label: `${baseLabel} HT`,
      debit: 0,
      credit: totalHt,
      paymentMethod: method,
    },
  ];

  if (totalTva > 0) {
    newRows.push({
      id: `${receipt.saleId}_C_4431`,
      storeId,
      saleId: receipt.saleId,
      journalCode: 'VE',
      dateIso: nowIso,
      accountCode: '4431',
      accountLabel: findLabel('4431'),
      label: `TVA ${rate}% sur ${receipt.saleId}`,
      debit: 0,
      credit: totalTva,
      paymentMethod: method,
    });
  }

  const next = [...newRows, ...existing];
  saveSyscohadaLedger(storeId, next);
  void pushSyscohadaToServer(storeId);
  return next;
}

export interface SyscohadaBalanceRow {
  accountCode: string;
  accountLabel: string;
  accountClass: number;
  totalDebit: number;
  totalCredit: number;
  soldeDebiteur: number;
  soldeCrediteur: number;
}

export function computeSyscohadaBalance(entries: SyscohadaJournalEntry[], storeId = 'default'): SyscohadaBalanceRow[] {
  const plan = getFullSyscohadaPlan(storeId);
  const map = new Map<string, { label: string; debit: number; credit: number }>();

  for (const e of entries) {
    const curr = map.get(e.accountCode) || {
      label: e.accountLabel || plan.find((p) => p.code === e.accountCode)?.label || `Compte ${e.accountCode}`,
      debit: 0,
      credit: 0,
    };
    curr.debit += Number(e.debit || 0);
    curr.credit += Number(e.credit || 0);
    map.set(e.accountCode, curr);
  }

  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([code, v]) => {
      const diff = v.debit - v.credit;
      return {
        accountCode: code,
        accountLabel: v.label,
        accountClass: Number(code[0]) || 0,
        totalDebit: v.debit,
        totalCredit: v.credit,
        soldeDebiteur: diff > 0 ? diff : 0,
        soldeCrediteur: diff < 0 ? Math.abs(diff) : 0,
      };
    });
}

export function computeSyscohadaSummary(entries: SyscohadaJournalEntry[]) {
  let totalDebit = 0;
  let totalCredit = 0;
  let cash571 = 0;
  let bank521 = 0;
  let debt411 = 0;
  let salesHt701 = 0;
  let tva4431 = 0;
  let totalCharges6 = 0;
  let totalProduits7 = 0;
  const uniqueSales = new Set<string>();

  for (const e of entries) {
    totalDebit += Number(e.debit || 0);
    totalCredit += Number(e.credit || 0);
    uniqueSales.add(e.saleId);
    if (e.accountCode.startsWith('57')) cash571 += e.debit - e.credit;
    if (e.accountCode.startsWith('52')) bank521 += e.debit - e.credit;
    if (e.accountCode.startsWith('41')) debt411 += e.debit - e.credit;
    if (e.accountCode === '701') salesHt701 += e.credit - e.debit;
    if (e.accountCode === '4431') tva4431 += e.credit - e.debit;
    if (e.accountCode.startsWith('6')) totalCharges6 += e.debit - e.credit;
    if (e.accountCode.startsWith('7')) totalProduits7 += e.credit - e.debit;
  }

  return {
    salesCount: uniqueSales.size,
    entriesCount: entries.length,
    totalDebit,
    totalCredit,
    isBalanced: totalDebit === totalCredit,
    cash571,
    bank521,
    debt411,
    salesHt701,
    tva4431,
    totalCharges6,
    totalProduits7,
    netResult: totalProduits7 - totalCharges6,
    totalTtc: salesHt701 + tva4431,
  };
}

/**
 * Génère une Clôture de Caisse Z scellée par empreinte SHA-256.
 * Ne comptabilise STRICTEMENT que les écritures postérieures à la dernière clôture Z
 * (afin que le Rapport Z du Jour 2 ne recompte jamais les ventes du Jour 1).
 */
export async function generateSealedZReport(storeId = 'default'): Promise<SyscohadaZClosureReport> {
  const allEntries = getSyscohadaLedger(storeId);
  const previous = getSyscohadaZReports(storeId);
  const lastClosedAt = previous[0]?.closedAt || null;
  const lastClosedMs = lastClosedAt ? Date.parse(lastClosedAt) : 0;

  const entries = lastClosedMs > 0
    ? allEntries.filter((e: any) => {
        const ts = Date.parse(String(e.createdAt || e.timestamp || e.date || ''));
        return !Number.isNaN(ts) && ts > lastClosedMs;
      })
    : allEntries;

  const summary = computeSyscohadaSummary(entries);
  const zNumber = `Z-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(previous.length + 1).padStart(3, '0')}`;
  const closedAt = new Date().toISOString();

  const rawPayload = JSON.stringify({
    zNumber,
    storeId,
    periodStart: lastClosedAt || 'GENESIS',
    closedAt,
    totalTtc: summary.totalTtc,
    totalHt: summary.salesHt701,
    totalTva: summary.tva4431,
    cashTotal: summary.cash571,
    mobileMoneyTotal: summary.bank521,
    creditTotal: summary.debt411,
    entriesCount: summary.entriesCount,
    prevSeal: previous[0]?.sha256Seal || 'GENESIS',
  });

  let sha256Seal = '';
  try {
    const hashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawPayload));
    sha256Seal = Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    sha256Seal = `seal_${Date.now().toString(16)}`;
  }

  const report: SyscohadaZClosureReport = {
    zNumber,
    storeId,
    closedAt,
    entriesCount: summary.entriesCount,
    salesCount: summary.salesCount,
    totalTtc: summary.totalTtc,
    totalHt: summary.salesHt701,
    totalTva: summary.tva4431,
    cashTotal: summary.cash571,
    mobileMoneyTotal: summary.bank521,
    creditTotal: summary.debt411,
    sha256Seal,
  };

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(`${Z_REPORTS_KEY_PREFIX}${storeId}`, JSON.stringify([report, ...previous].slice(0, 100)));
    } catch {}
    void pushSyscohadaToServer(storeId);
  }

  return report;
}

/**
 * Télécharge le Journal Comptable SYSCOHADA au format CSV (séparateur ;) compatible Sage 100 / Excel / Odoo,
 * incluant les mentions légales SYSCOHADA Révisé (Zone UEMOA) et la ligne de totalisation Débit/Crédit exacte en XOF.
 */
export function downloadSyscohadaCsv(
  storeId = 'default',
  legalMeta?: { storeName?: string; rccm?: string; ifu?: string }
): void {
  const entries = getSyscohadaLedger(storeId);
  const totalDebit = entries.reduce((sum, e) => sum + (Number(e.debit) || 0), 0);
  const totalCredit = entries.reduce((sum, e) => sum + (Number(e.credit) || 0), 0);
  const nowIso = new Date().toISOString();
  const entityName = (legalMeta?.storeName || `Boutique ${storeId}`).replace(/;/g, ',');

  const legalHeader = [
    `# NANASORE PRO — JOURNAL COMPTABLE SYSCOHADA REVISE (ZONE UEMOA / OHADA)`,
    `# Entite : ${entityName} | RCCM : ${legalMeta?.rccm || 'Non renseigne'} | IFU : ${legalMeta?.ifu || 'Non renseigne'}`,
    `# Devise officielle : XOF (FCFA) | Date edition : ${nowIso.slice(0, 19).replace('T', ' ')} UTC | Ecritures : ${entries.length}`,
  ].join('\n');

  const header = 'Journal;Date;Reference;Compte SYSCOHADA;Intitule Compte;Libelle Ecriture;Debit (XOF);Credit (XOF);Mode Reglement';
  const lines = entries.map((e) =>
    [
      e.journalCode || 'VE',
      e.dateIso.slice(0, 19).replace('T', ' '),
      e.saleId,
      e.accountCode,
      e.accountLabel,
      e.label.replace(/;/g, ','),
      Math.round(Number(e.debit) || 0),
      Math.round(Number(e.credit) || 0),
      e.paymentMethod,
    ].join(';')
  );
  const totalRow = `TOTAL;${nowIso.slice(0, 10)};EQUILIBRE_SYSCOHADA;;TOTAL GENERAL (XOF);Equilibre ${totalDebit === totalCredit ? 'OK' : 'ECART'};${Math.round(totalDebit)};${Math.round(totalCredit)};XOF`;
  const csv = `\uFEFF${legalHeader}\n${header}\n${lines.join('\n')}\n${totalRow}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Journal_SYSCOHADA_Sage100_${storeId}_${nowIso.slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
