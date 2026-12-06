import { useState, useEffect } from 'react';
import { extractPublicStoreRouteParams } from '../utils/themeRoutePrefix';
import { resolveProductFunnelEngine } from '../services/omniFunnelService';

/**
 * Retourne true UNIQUEMENT si le marchand a expressément coché ou sélectionné un tunnel
 * dans le constructeur de produits (hasModularFunnel === true, useUltimateFunnel === true,
 * ou linkedFunnelId / funnelId / modularFunnelSlug renseigné explicitement).
 */
export function hasExplicitProductFunnel(product: any): boolean {
  if (!product || typeof product !== 'object') return false;
  if (product.hasModularFunnel === true) return true;
  if (product.useUltimateFunnel === true) return true;
  if (typeof product.linkedFunnelId === 'string' && product.linkedFunnelId.trim().length > 0) return true;
  if (typeof product.funnelId === 'string' && product.funnelId.trim().length > 0) return true;
  if (typeof product.modularFunnelSlug === 'string' && product.modularFunnelSlug.trim().length > 0) return true;
  return false;
}

export type ProductOfferKind = 'digital' | 'service' | 'physical';

const DIGITAL_HINT_REGEX = /\b(digital|num[eé]rique|ebook|e-book|formation|cours|masterclass|template|mod[eè]le|pdf|guide|logiciel|saas|pack\s*digital|audio|podcast|webinaire|webinar|pdf|t[eé]l[eé]chargeable)\b/i;
const SERVICE_HINT_REGEX = /\b(service|prestation|coaching|consultation|audit|agence|shooting|design|montage|d[eé]veloppement|maintenance|r[eé]paration|coiffure|maquillage|traiteur|[eé]v[eé]nement|installation|nettoyage|plomberie|architecture|devis)\b/i;

/**
 * Détermine si un produit est digital, une prestation de service, ou un produit physique.
 */
export function resolveProductOfferKind(
  product: any,
  storeContext?: { storeThemeId?: string; merchantType?: string }
): ProductOfferKind {
  if (product && typeof product === 'object') {
    const explicit = String(product.offerType || product.productType || product.type || '').toLowerCase().trim();
    if (explicit === 'digital' || explicit === 'ebook' || explicit === 'course' || explicit === 'formation') return 'digital';
    if (explicit === 'service' || explicit === 'prestation' || explicit === 'booking') return 'service';
    if (explicit === 'physical' || explicit === 'physique') return 'physical';

    if (
      product.isDigital === true ||
      product.showDigitalVideoPreview === true ||
      Boolean(product.digitalFileUrl) ||
      Boolean(product.downloadUrl) ||
      Boolean(product.courseId)
    ) {
      return 'digital';
    }
    if (product.isService === true || product.linkedToLiveCoaching === true) {
      return 'service';
    }
  }

  const themeHint = String(storeContext?.storeThemeId || '').toLowerCase();
  if (themeHint.includes('digital') || storeContext?.merchantType === 'digital_creator') return 'digital';
  if (themeHint.includes('service')) return 'service';

  if (product && typeof product === 'object') {
    const text = `${product.category || ''} ${product.name || ''} ${product.badge || ''}`;
    if (DIGITAL_HINT_REGEX.test(text)) return 'digital';
    if (SERVICE_HINT_REGEX.test(text)) return 'service';
  }

  return 'physical';
}

export function isDigitalProduct(
  product: any,
  storeContext?: { storeThemeId?: string; merchantType?: string }
): boolean {
  return resolveProductOfferKind(product, storeContext) === 'digital';
}

export function isServiceProduct(
  product: any,
  storeContext?: { storeThemeId?: string; merchantType?: string }
): boolean {
  return resolveProductOfferKind(product, storeContext) === 'service';
}

/**
 * Détermine les boutons d'action sur un Live Stream :
 * - Digital : "Acheter" en priorité (+ "Commander sur WhatsApp" si le vendeur l'a activé)
 * - Prestation de service : "Commander sur WhatsApp" en priorité (+ "Acheter" si activé)
 * - Physique : "Commander sur WhatsApp" ET "Acheter" selon l'activation du vendeur
 */
export function resolveLiveStreamActionModes(
  product: any,
  options?: {
    whatsappPhone?: string;
    enableWhatsappOrder?: boolean;
    enableDirectBuy?: boolean;
  }
): {
  kind: ProductOfferKind;
  showWhatsapp: boolean;
  showBuyOnline: boolean;
  primary: 'whatsapp' | 'buy';
} {
  const kind = resolveProductOfferKind(product);
  const cleanWa = String(options?.whatsappPhone || '').replace(/[^0-9]/g, '');
  const hasWaNumber = cleanWa.length >= 6;

  // Activation explicite au niveau produit ou boutique
  const productMode = String(product?.liveCheckoutMode || '').toLowerCase();
  if (productMode === 'whatsapp_only') {
    return { kind, showWhatsapp: hasWaNumber, showBuyOnline: !hasWaNumber, primary: hasWaNumber ? 'whatsapp' : 'buy' };
  }
  if (productMode === 'buy_only') {
    return { kind, showWhatsapp: false, showBuyOnline: true, primary: 'buy' };
  }
  if (productMode === 'both') {
    return { kind, showWhatsapp: hasWaNumber, showBuyOnline: true, primary: kind === 'digital' ? 'buy' : (hasWaNumber ? 'whatsapp' : 'buy') };
  }

  const vendorWaEnabled = options?.enableWhatsappOrder;
  const vendorBuyEnabled = options?.enableDirectBuy;

  if (kind === 'digital') {
    const showWhatsapp = hasWaNumber && vendorWaEnabled === true;
    return { kind, showWhatsapp, showBuyOnline: true, primary: 'buy' };
  }

  if (kind === 'service') {
    const showWhatsapp = hasWaNumber && vendorWaEnabled !== false;
    const showBuyOnline = !showWhatsapp || vendorBuyEnabled === true;
    return { kind, showWhatsapp, showBuyOnline, primary: showWhatsapp ? 'whatsapp' : 'buy' };
  }

  // Produit physique en Live Stream : Commander sur WhatsApp + Acheter selon activation vendeur
  const showWhatsapp = hasWaNumber && vendorWaEnabled !== false;
  const showBuyOnline = !product?.codOnly && vendorBuyEnabled !== false;
  return {
    kind,
    showWhatsapp,
    showBuyOnline: showBuyOnline || !showWhatsapp,
    primary: showWhatsapp ? 'whatsapp' : 'buy',
  };
}

/**
 * Déclencheur universel d'ouverture de tunnel dans le tiroir dépliable.
 * Règle d'or de priorité (Priority Resolution Order) :
 * - Étape 1 (Priorité 1 - Obligatoire) : Funnel Builder Modulaire à 12 blocs ('t')
 * - Étape 2 (Priorité 2 - Conditionnelle) : Ultimate Funnel ('f') UNIQUEMENT si pas de 12 blocs ET useUltimateFunnel === true
 */
export const triggerOpenFunnel = (funnelId: string, title?: string, product?: any) => {
  if (typeof window !== 'undefined') {
    const raw = (funnelId || product?.linkedFunnelId || product?.id || '').trim();
    const cleanSlug = raw.replace(/^(?:[fct][\/-]|funnel-|tunnel-)/i, '');
    const resolvedEngine = resolveProductFunnelEngine(
      product || raw,
      /^c[\/-]/i.test(raw) ? 'c' : /^f[\/-]/i.test(raw) ? 'f' : 't'
    );
    const effectiveFunnelId = cleanSlug ? `${resolvedEngine}-${cleanSlug}` : raw;
    window.dispatchEvent(
      new CustomEvent('nana:open_funnel', {
        detail: {
          funnelId: effectiveFunnelId,
          title: title || product?.name,
          product: product || null,
          resolvedEngine
        }
      })
    );
  }
};

/**
 * Extraction déclarative des slugs depuis l'URL courante
 */
export function useParams<T extends Record<string, string | undefined>>(): T {
  if (typeof window === 'undefined') return {} as T;
  const pathname = window.location.pathname;
  const parsed = extractPublicStoreRouteParams(pathname);

  let storeSlug = parsed.storeIdFromPath || undefined;
  let productSlug = parsed.productIdFromPath || undefined;

  // Fallback paramètre d'URL ?store=... / ?shop=...
  if (!storeSlug) {
    const params = new URLSearchParams(window.location.search);
    const qStore = params.get('store') || params.get('storeId') || params.get('shop') || params.get('boutique');
    if (qStore) storeSlug = qStore;
    const qProd = params.get('produit') || params.get('product') || params.get('p');
    if (qProd) productSlug = qProd;
  }

  return { storeSlug, productSlug, themePrefix: parsed.themePrefix || undefined } as unknown as T;
}

/**
 * Extraction réactive des paramètres de recherche URL (?searchParams)
 */
export function useSearchParams(): [URLSearchParams, (params: URLSearchParams) => void] {
  const [searchParams, setSearchParams] = useState<URLSearchParams>(() => {
    return typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  });

  useEffect(() => {
    const handlePop = () => {
      setSearchParams(new URLSearchParams(window.location.search));
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  return [searchParams, setSearchParams];
}
