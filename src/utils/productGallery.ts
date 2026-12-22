import { StoreProductItem, ProductVariant } from '../apps/studio/components/storeBuilder/types';

/**
 * Moteur unifié de résolution de galerie d'images produit (zéro fausse image de démo).
 */
export function resolveProductGalleryImages(
  product: Partial<StoreProductItem> & Record<string, any>,
  fallbackIfCompletelyEmpty?: string
): string[] {
  const list: string[] = [];
  const pushIfValid = (u?: string) => {
    const clean = (u || '').trim();
    if (clean && !list.includes(clean)) {
      list.push(clean);
    }
  };

  pushIfValid(product?.image);
  pushIfValid(product?.photoUrl);

  if (Array.isArray(product?.images)) {
    product.images.forEach((img: string) => pushIfValid(img));
  }

  if (Array.isArray(product?.mediaSlides)) {
    product.mediaSlides.forEach((slide: any) => {
      if (slide && slide.type === 'image' && slide.url) {
        pushIfValid(slide.url);
      }
    });
  }

  if (Array.isArray(product?.variants)) {
    product.variants.forEach((v: ProductVariant) => {
      if (v?.imageUrl) pushIfValid(v.imageUrl);
    });
  }

  if (list.length === 0 && fallbackIfCompletelyEmpty) {
    list.push(fallbackIfCompletelyEmpty);
  }

  return list;
}

/**
 * Moteur unifié de filtrage catalogue & protection vitrine publique (zéro produit de démo en public).
 */
export function resolveEffectiveProducts<T extends StoreProductItem>({
  allProducts,
  filteredProducts,
  searchQuery,
  selectedCategory,
  isPublicView,
  demoProducts
}: {
  allProducts?: T[];
  filteredProducts?: T[];
  searchQuery?: string;
  selectedCategory?: string;
  isPublicView?: boolean;
  demoProducts: T[];
}): T[] {
  if (searchQuery && searchQuery.trim().length > 0) {
    return filteredProducts || [];
  }
  if (selectedCategory && selectedCategory !== 'Tous les produits' && selectedCategory !== 'Tous') {
    return filteredProducts || [];
  }
  if (filteredProducts && filteredProducts.length > 0) {
    return filteredProducts;
  }
  if (allProducts && allProducts.length > 0) {
    return allProducts;
  }
  if (isPublicView) {
    return [];
  }
  return demoProducts;
}

/**
 * Résout la variante active d'un produit à partir de la couleur / taille / ID sélectionné.
 */
export function resolveActiveVariant(
  product: Partial<StoreProductItem>,
  opts?: { variantId?: string; colorName?: string; size?: string }
): ProductVariant | null {
  const variants = product?.variants;
  if (!Array.isArray(variants) || variants.length === 0) return null;

  if (opts?.variantId) {
    const byId = variants.find((v) => v.id === opts.variantId);
    if (byId) return byId;
  }

  const c = (opts?.colorName || '').trim().toLowerCase();
  const s = (opts?.size || '').trim().toLowerCase();

  if (c && s) {
    const exact = variants.find(
      (v) =>
        (v.colorName || '').trim().toLowerCase() === c &&
        (v.size || '').trim().toLowerCase() === s
    );
    if (exact) return exact;
  }

  if (c) {
    const byColor = variants.find((v) => (v.colorName || '').trim().toLowerCase() === c);
    if (byColor) return byColor;
  }

  if (s) {
    const bySize = variants.find((v) => (v.size || '').trim().toLowerCase() === s);
    if (bySize) return bySize;
  }

  return variants[0] || null;
}
