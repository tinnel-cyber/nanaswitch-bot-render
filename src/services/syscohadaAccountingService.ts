/**
 * @file syscohadaAccountingService.ts
 * @description Moteur Comptable SYSCOHADA Révisé (OHADA / UEMOA) pour la Caisse POS :
 * - Écritures automatiques en partie double (Débit = Crédit)
 * - Plan comptable officiel : 571 Caisse, 521 Banque/Mobile Money, 411 Clients/Dettes, 701 Ventes, 4431 TVA
 * - Clôture de Caisse Z horodatée et scellée par empreinte SHA-256
 * - Export CSV comptable prêt pour expert-comptable / administration fiscale
 */

import type { ReceiptData } from '../utils/receiptGenerator';

export type SyscohadaAccountCode = '571' | '521' | '411' | '701' | '4431';

export const SYSCOHADA_ACCOUNTS: Record<SyscohadaAccountCode, string> = {
  '571': 'Caisse (Espèces)',
  '521': 'Banques & Mobile Money (Wave/OM/MTN)',
  '411': 'Clients — Créances & Dettes',
  '701': 'Ventes de marchandises',
  '4431': 'TVA facturée sur ventes',
};

export interface SyscohadaJournalEntry {
  id: string;
  storeId: string;
  saleId: string;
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
    localStorage.setItem(`${LEDGER_KEY_PREFIX}${storeId}`, JSON.stringify(entries.slice(0, 2000)));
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

/**
 * Enregistre une vente POS en écritures comptables SYSCOHADA équilibrées (Débit = Crédit).
 * Dédoublonné par `receipt.saleId`.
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
        : '521';

  const nowIso = new Date().toISOString();
  const baseLabel = `Vente POS ${receipt.saleId}`;
  const newRows: SyscohadaJournalEntry[] = [
    {
      id: `${receipt.saleId}_D_${debitAccount}`,
      storeId,
      saleId: receipt.saleId,
      dateIso: nowIso,
      accountCode: debitAccount,
      accountLabel: SYSCOHADA_ACCOUNTS[debitAccount],
      label: `${baseLabel} (${method})`,
      debit: totalTtc,
      credit: 0,
      paymentMethod: method,
    },
    {
      id: `${receipt.saleId}_C_701`,
      storeId,
      saleId: receipt.saleId,
      dateIso: nowIso,
      accountCode: '701',
      accountLabel: SYSCOHADA_ACCOUNTS['701'],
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
      dateIso: nowIso,
      accountCode: '4431',
      accountLabel: SYSCOHADA_ACCOUNTS['4431'],
      label: `TVA ${rate}% sur ${receipt.saleId}`,
      debit: 0,
      credit: totalTva,
      paymentMethod: method,
    });
  }

  const next = [...newRows, ...existing];
  saveSyscohadaLedger(storeId, next);
  return next;
}

export function computeSyscohadaSummary(entries: SyscohadaJournalEntry[]) {
  let totalDebit = 0;
  let totalCredit = 0;
  let cash571 = 0;
  let bank521 = 0;
  let debt411 = 0;
  let salesHt701 = 0;
  let tva4431 = 0;
  const uniqueSales = new Set<string>();

  for (const e of entries) {
    totalDebit += Number(e.debit || 0);
    totalCredit += Number(e.credit || 0);
    uniqueSales.add(e.saleId);
    if (e.accountCode === '571') cash571 += e.debit - e.credit;
    if (e.accountCode === '521') bank521 += e.debit - e.credit;
    if (e.accountCode === '411') debt411 += e.debit - e.credit;
    if (e.accountCode === '701') salesHt701 += e.credit - e.debit;
    if (e.accountCode === '4431') tva4431 += e.credit - e.debit;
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
    totalTtc: salesHt701 + tva4431,
  };
}

/**
 * Génère une Clôture de Caisse Z scellée par empreinte SHA-256.
 */
export async function generateSealedZReport(storeId = 'default'): Promise<SyscohadaZClosureReport> {
  const entries = getSyscohadaLedger(storeId);
  const summary = computeSyscohadaSummary(entries);
  const previous = getSyscohadaZReports(storeId);
  const zNumber = `Z-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(previous.length + 1).padStart(3, '0')}`;
  const closedAt = new Date().toISOString();

  const rawPayload = JSON.stringify({
    zNumber,
    storeId,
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
  }

  return report;
}

/**
 * Télécharge le Journal Comptable SYSCOHADA au format CSV (séparateur ;) compatible Excel / Sage / Odoo.
 */
export function downloadSyscohadaCsv(storeId = 'default'): void {
  const entries = getSyscohadaLedger(storeId);
  const header = 'Date;Reference;Compte SYSCOHADA;Intitule Compte;Libelle Ecriture;Debit (FCFA);Credit (FCFA);Mode Reglement';
  const lines = entries.map((e) =>
    [
      e.dateIso.slice(0, 19).replace('T', ' '),
      e.saleId,
      e.accountCode,
      e.accountLabel,
      e.label.replace(/;/g, ','),
      e.debit,
      e.credit,
      e.paymentMethod,
    ].join(';')
  );
  const csv = `\uFEFF${header}\n${lines.join('\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Journal_SYSCOHADA_${storeId}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
