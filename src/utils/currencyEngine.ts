import { useEffect, useState } from 'react';
import { StoreCurrencyCode } from '../types';

export interface StoreCurrencyInfo {
  code: StoreCurrencyCode;
  symbol: string;
  label: string;
  flag: string;
  /** Taux de conversion depuis 1 FCFA (XOF) */
  rateFromFcfa: number;
  decimals: number;
}

export const STORE_CURRENCIES: Record<StoreCurrencyCode, StoreCurrencyInfo> = {
  FCFA: { code: 'FCFA', symbol: 'FCFA', label: 'Franc CFA (XOF/XAF)', flag: '🇨🇮', rateFromFcfa: 1, decimals: 0 },
  EUR: { code: 'EUR', symbol: '€', label: 'Euro (EUR)', flag: '🇪🇺', rateFromFcfa: 1 / 655.957, decimals: 2 },
  USD: { code: 'USD', symbol: '$', label: 'Dollar US (USD)', flag: '🇺🇸', rateFromFcfa: 1 / 605, decimals: 2 },
  GHS: { code: 'GHS', symbol: 'GH₵', label: 'Cedi Ghanéen (GHS)', flag: '🇬🇭', rateFromFcfa: 1 / 42, decimals: 2 },
  NGN: { code: 'NGN', symbol: '₦', label: 'Naira Nigérian (NGN)', flag: '🇳🇬', rateFromFcfa: 2.55, decimals: 0 },
};

const STORAGE_KEY = 'nana_store_currency';

export function getActiveStoreCurrency(fallback: StoreCurrencyCode = 'FCFA'): StoreCurrencyCode {
  if (typeof window === 'undefined') return fallback;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY) as StoreCurrencyCode | null;
    if (saved && STORE_CURRENCIES[saved]) return saved;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export function setActiveStoreCurrency(code: StoreCurrencyCode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent('nana:currency_changed', { detail: { currency: code } }));
}

export function formatStorePrice(amountFcfa: number | string | undefined, currencyCode: StoreCurrencyCode = 'FCFA'): string {
  const num = Number(amountFcfa) || 0;
  const info = STORE_CURRENCIES[currencyCode] || STORE_CURRENCIES.FCFA;
  const converted = num * info.rateFromFcfa;
  if (info.code === 'FCFA') {
    return `${Math.round(converted).toLocaleString('fr-FR')} FCFA`;
  }
  if (info.code === 'NGN') {
    return `${info.symbol}${Math.round(converted).toLocaleString('en-US')}`;
  }
  return `${converted.toFixed(info.decimals)} ${info.symbol}`;
}

export function useStoreCurrency(defaultCurrency: StoreCurrencyCode = 'FCFA'): StoreCurrencyCode {
  const [currency, setCurrency] = useState<StoreCurrencyCode>(() => getActiveStoreCurrency(defaultCurrency));

  useEffect(() => {
    setCurrency(getActiveStoreCurrency(defaultCurrency));
  }, [defaultCurrency]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = (e: Event) => {
      const evt = e as CustomEvent<{ currency: StoreCurrencyCode }>;
      if (evt.detail?.currency && STORE_CURRENCIES[evt.detail.currency]) {
        setCurrency(evt.detail.currency);
      }
    };
    window.addEventListener('nana:currency_changed', handler);
    return () => window.removeEventListener('nana:currency_changed', handler);
  }, []);

  return currency;
}
