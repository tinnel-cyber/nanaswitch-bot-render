import { ThemeCustomizationConfig } from '../types';

/**
 * Schéma universel standardisé de personnalisation modulaire du Hero au Footer.
 * Compatible avec la structure Firebase SaaS :
 * {
 *   "themeId": "...",
 *   "customization": {
 *     "hero": { "title": "...", "subtitle": "...", "ctaText": "...", "bannerUrl": "..." },
 *     "features": { "title": "...", "subtitle": "...", "items": [...] },
 *     "productsGrid": { "title": "...", "subtitle": "...", "ctaText": "..." },
 *     "footer": { "aboutText": "...", "contactPhone": "...", "copyright": "..." }
 *   }
 * }
 */

export interface ModularHeroConfig {
  title?: string;
  subtitle?: string;
  ctaText?: string;
  bannerUrl?: string;
  description?: string;
  videoUrl?: string;
  priceHighlight?: string;
}

export interface FeatureItemConfig {
  title: string;
  desc?: string;
  icon?: string;
}

export interface ModularFeaturesConfig {
  title?: string;
  subtitle?: string;
  items?: FeatureItemConfig[];
}

export interface ModularProductsGridConfig {
  title?: string;
  subtitle?: string;
  ctaText?: string;
  categoryFilter?: string;
}

export interface ModularFooterConfig {
  aboutText?: string;
  contactPhone?: string;
  copyright?: string;
  address?: string;
  email?: string;
}

export interface UniversalThemeCustomizationSchema {
  themeId?: string;
  customization?: {
    hero?: ModularHeroConfig;
    features?: ModularFeaturesConfig;
    productsGrid?: ModularProductsGridConfig;
    footer?: ModularFooterConfig;
  };
}

/**
 * Normalise et fusionne toute configuration (plate ou imbriquée sous `customization`)
 * en garantissant la disponibilité des deux accès sans aucune régression.
 */
export function normalizeModularCustomization(
  rawConfig: any = {},
  storeConfig: any = {}
): ThemeCustomizationConfig & UniversalThemeCustomizationSchema {
  const custom = rawConfig?.customization || {};

  // Résolution du Hero (les champs plats éditables dans le Studio sont prioritaires
  // pour que toute modification soit immédiatement visible et persistée, avec repli sur le schéma imbriqué)
  const pickText = (...vals: any[]) => {
    for (const v of vals) {
      if (typeof v === 'string' && v.trim() !== '') return v;
    }
    return '';
  };
  const heroTitle = pickText(rawConfig?.heroTitle, custom.hero?.title, storeConfig?.storeName) || 'Vitrine Officielle';
  const heroSubtitle = pickText(rawConfig?.heroSubtitle, custom.hero?.subtitle, rawConfig?.heroDescription) || 'Sélection Exclusive';
  const heroCtaText = pickText(rawConfig?.heroCtaText, custom.hero?.ctaText) || 'Découvrir la collection';
  const heroBannerUrl = pickText(rawConfig?.heroBannerImageUrl, custom.hero?.bannerUrl, storeConfig?.bannerImage);
  const heroDescription = pickText(rawConfig?.heroDescription, custom.hero?.description, storeConfig?.description);
  const heroVideoUrl = pickText(rawConfig?.heroVideoUrl, custom.hero?.videoUrl);
  const heroPriceHighlight = pickText(rawConfig?.heroPriceHighlight, custom.hero?.priceHighlight);

  // Résolution des Features / Réassurance
  const featuresTitle = pickText(custom.features?.title) || 'Nos Engagements & Garanties';
  const featuresSubtitle = pickText(custom.features?.subtitle) || 'Commandez en toute sérénité';
  const nestedItems: FeatureItemConfig[] = Array.isArray(custom.features?.items) ? custom.features.items : [];
  const defaultItems: FeatureItemConfig[] = [
    {
      title: pickText(rawConfig?.reassurance1Title, nestedItems[0]?.title) || 'Livraison Express 24h/48h',
      desc: pickText(rawConfig?.reassurance1Desc, nestedItems[0]?.desc) || 'Expédition rapide et sécurisée à domicile ou en point relais',
      icon: 'truck'
    },
    {
      title: pickText(rawConfig?.reassurance2Title, nestedItems[1]?.title) || 'Paiement 100% Sécurisé',
      desc: pickText(rawConfig?.reassurance2Desc, nestedItems[1]?.desc) || 'Mobile Money (Wave, Orange, Moov, MTN) & Espèces à la livraison',
      icon: 'shield'
    },
    {
      title: pickText(rawConfig?.reassurance3Title, nestedItems[2]?.title) || 'Service Client VIP 7j/7',
      desc: pickText(rawConfig?.reassurance3Desc, nestedItems[2]?.desc) || 'Une équipe dédiée vous accompagne en direct sur WhatsApp',
      icon: 'headphones'
    }
  ];
  const featuresItems = defaultItems;

  // Résolution de la grille de produits (ProductsGrid)
  const productsGridTitle = pickText(rawConfig?.catalogTitle, custom.productsGrid?.title) || 'Articles Phares & Nouveautés';
  const productsGridSubtitle = pickText(rawConfig?.catalogSubtitle, custom.productsGrid?.subtitle) || 'Sélection exclusive certifiée et prête à l’expédition';
  const productsGridCtaText = pickText(custom.productsGrid?.ctaText) || 'Commander';

  // Résolution du Footer
  const currentYear = new Date().getFullYear();
  const footerStoreName = pickText(rawConfig?.storeName, storeConfig?.storeName) || 'Boutique';
  const footerAboutText = pickText(rawConfig?.footerAboutText, custom.footer?.aboutText, storeConfig?.description) || 'Boutique en ligne officielle certifiée Nanasore SaaS.';
  const footerContactPhone = pickText(rawConfig?.whatsappNumber, rawConfig?.supportPhone, custom.footer?.contactPhone, storeConfig?.whatsappPhone);
  const footerCopyright = pickText(rawConfig?.copyrightText, custom.footer?.copyright) || `© ${currentYear} ${footerStoreName}. Tous droits réservés.`;
  const footerAddress = pickText(rawConfig?.footerAddress, custom.footer?.address, storeConfig?.address) || 'Afrique de l’Ouest';
  const footerEmail = pickText(rawConfig?.footerEmail, custom.footer?.email);

  const normalizedCustomization = {
    hero: {
      title: heroTitle,
      subtitle: heroSubtitle,
      ctaText: heroCtaText,
      bannerUrl: heroBannerUrl,
      description: heroDescription,
      videoUrl: heroVideoUrl,
      priceHighlight: heroPriceHighlight
    },
    features: {
      title: featuresTitle,
      subtitle: featuresSubtitle,
      items: featuresItems
    },
    productsGrid: {
      title: productsGridTitle,
      subtitle: productsGridSubtitle,
      ctaText: productsGridCtaText
    },
    footer: {
      aboutText: footerAboutText,
      contactPhone: footerContactPhone,
      copyright: footerCopyright,
      address: footerAddress,
      email: footerEmail
    }
  };

  const rawHeroSlides = Array.isArray(rawConfig?.heroSlides) ? rawConfig.heroSlides : [];
  // Conserve les index des slides (0..2) : un slide 2 renseigné seul ne doit pas glisser en slide 1.
  const normalizedRawSlides = [0, 1, 2].map((idx) => {
    const slide: any = rawHeroSlides[idx] || {};
    return {
      image: typeof slide?.image === 'string' ? slide.image : '',
      badge: typeof slide?.badge === 'string' ? slide.badge : '',
      title: typeof slide?.title === 'string' ? slide.title : '',
      subtitle: typeof slide?.subtitle === 'string' ? slide.subtitle : '',
      ctaText: typeof slide?.ctaText === 'string' ? slide.ctaText : '',
    };
  });
  const isSlideFilled = (slide: { image: string; badge: string; title: string; subtitle: string; ctaText: string }) =>
    Boolean(slide.image || slide.badge || slide.title || slide.subtitle || slide.ctaText);
  let lastFilledSlideIdx = -1;
  normalizedRawSlides.forEach((slide, idx) => {
    if (isSlideFilled(slide)) lastFilledSlideIdx = idx;
  });
  const heroSlides = lastFilledSlideIdx >= 0
    ? normalizedRawSlides.slice(0, lastFilledSlideIdx + 1)
    : [];

  return {
    ...rawConfig,
    customization: normalizedCustomization,
    heroSlides: heroSlides.length > 0 ? heroSlides : undefined,
    // Rétrocompatibilité totale avec les champs plats existants
    heroTitle,
    heroSubtitle,
    heroBadgeText: rawConfig?.heroBadgeText ?? '',
    heroCtaText,
    heroBannerImageUrl: heroBannerUrl,
    heroDescription,
    heroVideoUrl,
    heroPriceHighlight,
    storeLocationText: rawConfig?.storeLocationText ?? '',
    footerPoweredByText: rawConfig?.footerPoweredByText ?? '',
    catalogTitle: productsGridTitle,
    catalogSubtitle: productsGridSubtitle,
    footerAboutText,
    whatsappNumber: footerContactPhone,
    copyrightText: footerCopyright,
    footerAddress,
    footerEmail,
    reassurance1Title: featuresItems[0]?.title,
    reassurance1Desc: featuresItems[0]?.desc,
    reassurance2Title: featuresItems[1]?.title,
    reassurance2Desc: featuresItems[1]?.desc,
    reassurance3Title: featuresItems[2]?.title,
    reassurance3Desc: featuresItems[2]?.desc,
    reassurance4Title: rawConfig?.reassurance4Title ?? custom.features?.items?.[3]?.title,
    reassurance4Desc: rawConfig?.reassurance4Desc ?? custom.features?.items?.[3]?.desc
  };
}
