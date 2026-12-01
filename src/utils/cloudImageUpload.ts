import { uploadImageToImgbb } from '../services/imgbbService';

/**
 * Compresse une image côté client vers WebP (ou JPEG si WebP non supporté)
 * puis la téléverse vers le CDN cloud (ImgBB / S3) afin d'éviter le stockage Base64 lourd en base.
 * Repli propre sur DataURL compressé uniquement si le réseau/CDN est indisponible.
 */
export async function compressImageBlob(
  file: File | Blob,
  maxSize = 1000,
  quality = 0.82
): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(maxSize / Math.max(img.width, img.height), 1);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/webp', quality);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve({ blob, dataUrl });
            } else {
              resolve({ blob: file, dataUrl });
            }
          },
          'image/webp',
          quality
        );
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      if (typeof event.target?.result === 'string') {
        img.src = event.target.result;
      }
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

export async function uploadProductImageToCloud(
  file: File,
  maxSize = 1000
): Promise<{ url: string; isCloud: boolean }> {
  const { blob, dataUrl } = await compressImageBlob(file, maxSize, 0.82);

  // 1. Tenter le téléversement CDN ImgBB (léger, rapide, HTTPS)
  try {
    const webpFile = new File([blob], (file.name || 'product').replace(/\.[^.]+$/, '.webp'), {
      type: 'image/webp'
    });
    const res = await uploadImageToImgbb(webpFile);
    if (res && res.url && res.url.startsWith('http')) {
      return { url: res.url, isCloud: true };
    }
  } catch (err) {
    console.warn('[cloudImageUpload] Repli local compressé suite à erreur CDN:', err);
  }

  // 2. Repli propre sur WebP compressé si hors-ligne
  return { url: dataUrl, isCloud: false };
}
