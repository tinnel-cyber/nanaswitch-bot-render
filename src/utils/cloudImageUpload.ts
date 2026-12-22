import { uploadImageToImgbb } from '../services/imgbbService';
import { uploadImageToS3 } from '../services/s3UploadService';
import { supabase } from '../lib/supabase';

export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  originalSize: number;
  compressedSize: number;
  savedPercent: number;
}

export interface CloudImageUploadResult {
  url: string;
  isCloud: boolean;
  provider: 's3-direct' | 's3-sdk' | 'imgbb' | 'local';
  originalSize: number;
  compressedSize: number;
  savedPercent: number;
}

/**
 * Redimensionnement progressif haute qualité (step-down bicubique sur Canvas)
 * Préserve la netteté des détails produits, textes et textures sans crénelage.
 */
function drawImageHighQuality(
  img: HTMLImageElement,
  targetW: number,
  targetH: number
): HTMLCanvasElement {
  let curW = img.naturalWidth || img.width;
  let curH = img.naturalHeight || img.height;

  // Étapes intermédiaires x0.5 quand l'image source est très grande (> 2x la cible)
  let sourceCanvas: HTMLCanvasElement | HTMLImageElement = img;
  while (curW * 0.5 > targetW && curH * 0.5 > targetH) {
    const nextW = Math.max(targetW, Math.round(curW * 0.5));
    const nextH = Math.max(targetH, Math.round(curH * 0.5));
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = nextW;
    stepCanvas.height = nextH;
    const stepCtx = stepCanvas.getContext('2d');
    if (!stepCtx) break;
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = 'high';
    stepCtx.drawImage(sourceCanvas, 0, 0, nextW, nextH);
    sourceCanvas = stepCanvas;
    curW = nextW;
    curH = nextH;
  }

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = targetW;
  finalCanvas.height = targetH;
  const ctx = finalCanvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);
  return finalCanvas;
}

function canvasToBlobAsync(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Véritable compression haute fidélité sans détruire la qualité visuelle :
 * - Résolution Retina (1600px max par défaut)
 * - Rééchantillonnage progressif haute netteté (`imageSmoothingQuality = 'high'`)
 * - WebP qualité adaptative (0.88 -> 0.84 -> 0.80 uniquement si > 380 Ko)
 * - Zéro double compression si le fichier est déjà un WebP léger (< 250 Ko)
 */
export async function compressImageBlob(
  file: File | Blob,
  maxSize = 1600,
  initialQuality = 0.88,
  targetMaxBytes = 380 * 1024
): Promise<CompressedImageResult> {
  const originalSize = file.size || 0;

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = async () => {
      try {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        URL.revokeObjectURL(objectUrl);

        // Si déjà un WebP propre, léger et dans les dimensions, on évite toute recompression
        if (file.type === 'image/webp' && originalSize > 0 && originalSize <= 250 * 1024 && Math.max(natW, natH) <= maxSize) {
          const dataUrl = await blobToDataUrl(file);
          resolve({
            blob: file,
            dataUrl,
            mimeType: 'image/webp',
            width: natW,
            height: natH,
            originalSize,
            compressedSize: originalSize,
            savedPercent: 0,
          });
          return;
        }

        const scale = Math.min(maxSize / Math.max(natW, natH), 1);
        const targetW = Math.max(1, Math.round(natW * scale));
        const targetH = Math.max(1, Math.round(natH * scale));
        const canvas = drawImageHighQuality(img, targetW, targetH);

        // Encodage WebP adaptatif préservant la qualité (plancher à 0.78 pour ne jamais dégrader la photo)
        let chosenMime = 'image/webp';
        let bestBlob = await canvasToBlobAsync(canvas, 'image/webp', initialQuality);

        // Fallback JPEG si le navigateur ne supporte pas WebP (ex: vieux Safari)
        if (!bestBlob || bestBlob.type !== 'image/webp') {
          chosenMime = 'image/jpeg';
          bestBlob = await canvasToBlobAsync(canvas, 'image/jpeg', initialQuality);
        }

        if (bestBlob && bestBlob.size > targetMaxBytes) {
          for (const q of [0.84, 0.80, 0.78]) {
            const candidate = await canvasToBlobAsync(canvas, chosenMime, q);
            if (candidate && candidate.size < bestBlob.size) {
              bestBlob = candidate;
            }
            if (bestBlob.size <= targetMaxBytes) break;
          }
        }

        // Si la version compressée est plus lourde que l'original et dimensions identiques, garder l'original
        const finalBlob =
          bestBlob && (bestBlob.size < originalSize || scale < 1) ? bestBlob : file;
        const finalMime = finalBlob.type || chosenMime;
        const dataUrl = await blobToDataUrl(finalBlob);
        const compressedSize = finalBlob.size || originalSize;
        const savedPercent =
          originalSize > 0
            ? Math.max(0, Math.round(((originalSize - compressedSize) / originalSize) * 100))
            : 0;

        resolve({
          blob: finalBlob,
          dataUrl,
          mimeType: finalMime,
          width: targetW,
          height: targetH,
          originalSize,
          compressedSize,
          savedPercent,
        });
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Fichier image invalide ou corrompu'));
    };

    img.src = objectUrl;
  });
}

/**
 * Upload direct sur Amazon S3 via URL présignée générée par le serveur (/api/media/presign-image)
 */
async function uploadCompressedBlobDirectToS3(
  blob: Blob,
  fileName: string,
  contentType: string,
  folder = 'product-images',
  onProgress?: (percent: number) => void
): Promise<string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const { data } = await supabase.auth.getSession();
    if (data?.session?.access_token) {
      headers.Authorization = `Bearer ${data.session.access_token}`;
    }
  } catch {}

  const presignRes = await fetch('/api/media/presign-image', {
    method: 'POST',
    headers,
    body: JSON.stringify({ fileName, contentType, folder }),
  });

  if (!presignRes.ok) {
    throw new Error(`Presign S3 indisponible (${presignRes.status})`);
  }

  const presignData = await presignRes.json();
  if (!presignData?.uploadUrl || !presignData?.publicUrl) {
    throw new Error('Réponse presign S3 incomplète');
  }

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', presignData.uploadUrl, true);
    xhr.setRequestHeader('Content-Type', presignData.contentType || contentType);
    if (onProgress) {
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          onProgress(Math.round((ev.loaded / ev.total) * 100));
        }
      };
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Échec PUT direct S3 (HTTP ${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error('Erreur réseau lors du PUT direct S3'));
    xhr.send(blob);
  });

  return String(presignData.publicUrl);
}

/**
 * Pipeline officiel d'upload d'image produit :
 * 1. Compression haute fidélité WebP côté client (1600px, qualité adaptative 0.88->0.78)
 * 2. Upload DIRECT Amazon S3 via URL présignée serveur (/api/media/presign-image)
 * 3. Repli S3 SDK -> ImgBB -> DataURL WebP compressé si hors-ligne
 */
export async function uploadProductImageToCloud(
  file: File,
  maxSize = 1600,
  options?: { folder?: string; onProgress?: (percent: number) => void }
): Promise<CloudImageUploadResult> {
  const compressed = await compressImageBlob(file, maxSize, 0.88);
  const ext = compressed.mimeType === 'image/jpeg' ? 'jpg' : 'webp';
  const cleanFileName = (file.name || 'product').replace(/\.[^.]+$/, `.${ext}`);

  // 1. Priorité absolue : Upload DIRECT Amazon S3 via URL présignée serveur
  try {
    const s3Url = await uploadCompressedBlobDirectToS3(
      compressed.blob,
      cleanFileName,
      compressed.mimeType,
      options?.folder || 'product-images',
      options?.onProgress
    );
    if (s3Url && s3Url.startsWith('http')) {
      return {
        url: s3Url,
        isCloud: true,
        provider: 's3-direct',
        originalSize: compressed.originalSize,
        compressedSize: compressed.compressedSize,
        savedPercent: compressed.savedPercent,
      };
    }
  } catch (s3Err) {
    console.warn('[cloudImageUpload] Presign S3 direct indisponible, tentative SDK S3 :', s3Err);
  }

  // 2. Repli S3 SDK direct si configuré
  try {
    const { imageUrl } = await uploadImageToS3(compressed.blob, cleanFileName, options?.onProgress);
    if (imageUrl && imageUrl.startsWith('http')) {
      return {
        url: imageUrl,
        isCloud: true,
        provider: 's3-sdk',
        originalSize: compressed.originalSize,
        compressedSize: compressed.compressedSize,
        savedPercent: compressed.savedPercent,
      };
    }
  } catch (sdkErr) {
    console.warn('[cloudImageUpload] S3 SDK indisponible, repli ImgBB :', sdkErr);
  }

  // 3. Repli CDN ImgBB
  try {
    const webpFile = new File([compressed.blob], cleanFileName, { type: compressed.mimeType });
    const res = await uploadImageToImgbb(webpFile);
    if (res && res.url && res.url.startsWith('http')) {
      return {
        url: res.url,
        isCloud: true,
        provider: 'imgbb',
        originalSize: compressed.originalSize,
        compressedSize: compressed.compressedSize,
        savedPercent: compressed.savedPercent,
      };
    }
  } catch (imgbbErr) {
    console.warn('[cloudImageUpload] Repli local compressé suite à erreur CDN :', imgbbErr);
  }

  // 4. Repli propre hors-ligne (WebP compressé)
  return {
    url: compressed.dataUrl,
    isCloud: false,
    provider: 'local',
    originalSize: compressed.originalSize,
    compressedSize: compressed.compressedSize,
    savedPercent: compressed.savedPercent,
  };
}
