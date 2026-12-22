/**
 * @file screenRecorderService.ts
 * @description Enregistreur d'écran & capture d'image professionnel 100% local (zéro stockage Cloud).
 * - Capture d'écran (PC) ou Caméra directe (Mobile / Facecam)
 * - Bulle Caméra (PiP) activable/désactivable en temps réel : Rond ou Carré arrondi, 4 coins, redimensionnable, miroir
 * - Mixage audio propre (Micro + Audio système via AudioContext)
 * - Capture photo instantanée (.PNG) avec téléchargement direct
 * - Enregistrement vidéo (.MP4 / .WebM) avec Pause/Reprendre et téléchargement direct sur l'appareil
 */

export type RecorderMode = 'screen' | 'app_screen' | 'camera';
export type CamBubbleShape = 'circle' | 'square';
export type CamBubbleCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
export type RecorderQuality = '720p' | '1080p';

export interface BrushPoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  hue?: number;
  t: number;
}

export interface BrushStroke {
  id: string;
  points: BrushPoint[];
  color: string;
  isRainbow: boolean;
  lineWidth: number;
  laserFade: boolean;
  createdAt: number;
}

export interface TouchIndicator {
  id: number;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  startedAt: number;
  lastMovedAt: number;
  active: boolean;
  trail: Array<{ x: number; y: number; t: number }>;
}

export interface CamBubbleConfig {
  enabled: boolean;
  shape: CamBubbleShape;
  corner: CamBubbleCorner;
  sizePct: number; // 14 .. 34
  mirror: boolean;
}

export interface BrandWatermarkConfig {
  enabled: boolean;
  text: string;
  logoDataUrl?: string;
  corner: CamBubbleCorner;
  opacity: number; // 0.2 .. 1.0
  color: string;
  sizePct: number; // 8 .. 22
}

export interface ScreenRecorderOptions {
  mode: RecorderMode;
  quality: RecorderQuality;
  aspectRatio?: '16:9' | '9:16' | '1:1';
  fps?: 24 | 30 | 60;
  outputFormat?: 'auto' | 'mp4' | 'webm';
  hideBrowserAddressBar?: boolean;
  captureAngle?: 'full' | 'zoom_center' | 'left_half' | 'right_half';
  autoDownload?: boolean;
  includeMic: boolean;
  includeSystemAudio: boolean;
  cameraDeviceId?: string;
  micDeviceId?: string;
  facingMode?: 'user' | 'environment';
  existingCamStream?: MediaStream | null;
  bubble: CamBubbleConfig;
  watermark?: BrandWatermarkConfig;
  touchTrackingEnabled?: boolean;
  initialBrushStrokes?: BrushStroke[];
  previewCanvas?: HTMLCanvasElement | null;
  onStop?: (result: RecordedMediaResult) => void;
  onError?: (message: string) => void;
}

export interface RecordedMediaResult {
  file: File;
  blob: Blob;
  url: string;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
}

export interface MediaDeviceLists {
  cameras: MediaDeviceInfo[];
  microphones: MediaDeviceInfo[];
}

export async function listAvailableMediaDevices(requestPermissionIfNeeded = false): Promise<MediaDeviceLists> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return { cameras: [], microphones: [] };
  }
  if (requestPermissionIfNeeded && navigator.mediaDevices.getUserMedia) {
    try {
      const tmp = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      tmp.getTracks().forEach((t) => t.stop());
    } catch {
      try {
        const tmpAudio = await navigator.mediaDevices.getUserMedia({ audio: true });
        tmpAudio.getTracks().forEach((t) => t.stop());
      } catch {}
    }
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return {
      cameras: devices.filter((d) => d.kind === 'videoinput'),
      microphones: devices.filter((d) => d.kind === 'audioinput')
    };
  } catch {
    return { cameras: [], microphones: [] };
  }
}

export function isScreenCaptureSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices) &&
    typeof (navigator.mediaDevices as any).getDisplayMedia === 'function'
  );
}

export function triggerDirectDownload(blobOrUrl: Blob | string, filename: string): void {
  const isBlob = typeof blobOrUrl !== 'string';
  const url = isBlob ? URL.createObjectURL(blobOrUrl) : blobOrUrl;
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (isBlob) {
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }
}

function resolveRecorderCanvasSize(
  quality: RecorderQuality,
  aspectRatio: '16:9' | '9:16' | '1:1' = '16:9'
): { width: number; height: number } {
  const baseShort = quality === '1080p' ? 1080 : 720;
  if (aspectRatio === '9:16') {
    return { width: baseShort, height: quality === '1080p' ? 1920 : 1280 };
  }
  if (aspectRatio === '1:1') {
    return { width: baseShort, height: baseShort };
  }
  return { width: quality === '1080p' ? 1920 : 1280, height: baseShort };
}

function drawBrandWatermarkOnCanvas(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  wm: BrandWatermarkConfig | undefined,
  logoImg: HTMLImageElement | null
): void {
  if (!wm || !wm.enabled) return;
  const cleanText = String(wm.text || '').trim();
  const hasLogo = Boolean(logoImg && logoImg.complete && logoImg.naturalWidth > 0);
  if (!cleanText && !hasLogo) return;

  const margin = Math.round(Math.min(W, H) * 0.03);
  const scaleFactor = Math.max(8, Math.min(22, Number(wm.sizePct) || 12)) / 100;
  const logoH = hasLogo ? Math.round(Math.min(W, H) * scaleFactor * 0.65) : 0;
  const logoW = hasLogo && logoImg ? Math.round((logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight)) * logoH) : 0;
  const fontSize = Math.max(14, Math.round(Math.min(W, H) * scaleFactor * 0.24));
  const padX = Math.round(fontSize * 0.75);
  const padY = Math.round(fontSize * 0.45);
  const gap = hasLogo && cleanText ? Math.round(fontSize * 0.5) : 0;

  ctx.save();
  ctx.globalAlpha = Math.max(0.2, Math.min(1, Number(wm.opacity) || 0.8));
  ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
  const textW = cleanText ? Math.ceil(ctx.measureText(cleanText).width) : 0;

  const boxW = padX * 2 + logoW + gap + textW;
  const boxH = Math.max(logoH, fontSize) + padY * 2;

  let bx = margin;
  let by = margin;
  if (wm.corner === 'top-right') {
    bx = W - boxW - margin;
    by = margin;
  } else if (wm.corner === 'bottom-left') {
    bx = margin;
    by = H - boxH - margin;
  } else if (wm.corner === 'bottom-right') {
    bx = W - boxW - margin;
    by = H - boxH - margin;
  }

  // Cartouche vitrée discrète si texte présent (garantit lisibilité sur fond clair ou sombre)
  if (cleanText) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, Math.round(boxH * 0.32));
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  let cursorX = bx + padX;
  if (hasLogo && logoImg) {
    const ly = by + (boxH - logoH) / 2;
    ctx.drawImage(logoImg, cursorX, ly, logoW, logoH);
    cursorX += logoW + gap;
  }

  if (cleanText) {
    ctx.fillStyle = wm.color || '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 4;
    ctx.fillText(cleanText, cursorX, by + boxH / 2);
  }

  ctx.restore();
}

/**
 * Dessine les tracés du pinceau multicolore (y compris mode Arc-en-ciel & Laser fade)
 */
export function drawBrushStrokesOnCanvas(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  strokes: BrushStroke[],
  nowMs: number = Date.now()
): void {
  if (!strokes || strokes.length === 0) return;
  const scaleRef = Math.min(W, H) / 720;

  for (const stroke of strokes) {
    if (!stroke.points || stroke.points.length === 0) continue;

    let alpha = 1;
    if (stroke.laserFade) {
      const age = nowMs - stroke.createdAt;
      if (age > 2600) continue;
      if (age > 1700) {
        alpha = Math.max(0, 1 - (age - 1700) / 900);
      }
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const lw = Math.max(2, stroke.lineWidth * scaleRef);
    ctx.lineWidth = lw;

    if (stroke.points.length === 1) {
      const p = stroke.points[0];
      const fill = stroke.isRainbow ? `hsl(${Math.round(p.hue || 0) % 360}, 95%, 58%)` : stroke.color;
      ctx.fillStyle = fill;
      ctx.shadowColor = fill;
      ctx.shadowBlur = lw * 0.9;
      ctx.beginPath();
      ctx.arc(p.x * W, p.y * H, lw / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    if (stroke.isRainbow) {
      for (let i = 1; i < stroke.points.length; i++) {
        const p0 = stroke.points[i - 1];
        const p1 = stroke.points[i];
        const hue = Math.round(p1.hue ?? (i * 12) % 360) % 360;
        const segColor = `hsl(${hue}, 95%, 58%)`;
        ctx.strokeStyle = segColor;
        ctx.shadowColor = segColor;
        ctx.shadowBlur = lw * 0.7;
        ctx.beginPath();
        ctx.moveTo(p0.x * W, p0.y * H);
        ctx.lineTo(p1.x * W, p1.y * H);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = stroke.color;
      ctx.shadowColor = stroke.color;
      ctx.shadowBlur = lw * 0.65;
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x * W, stroke.points[0].y * H);
      for (let i = 1; i < stroke.points.length - 1; i++) {
        const xc = ((stroke.points[i].x + stroke.points[i + 1].x) / 2) * W;
        const yc = ((stroke.points[i].y + stroke.points[i + 1].y) / 2) * H;
        ctx.quadraticCurveTo(stroke.points[i].x * W, stroke.points[i].y * H, xc, yc);
      }
      const last = stroke.points[stroke.points.length - 1];
      ctx.lineTo(last.x * W, last.y * H);
      ctx.stroke();
    }

    ctx.restore();
  }
}

/**
 * Dessine les indicateurs de touchés du doigt & le suivi de mouvement (ripples + traînée comète)
 */
export function drawTouchTrackingOnCanvas(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  touches: TouchIndicator[],
  nowMs: number = Date.now()
): void {
  if (!touches || touches.length === 0) return;
  const baseR = Math.max(18, Math.round(Math.min(W, H) * 0.036));

  for (const touch of touches) {
    // 1. Traînée de mouvement (comète lumineuse)
    const recentTrail = touch.trail.filter((pt) => nowMs - pt.t < 480);
    if (recentTrail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < recentTrail.length; i++) {
        const p0 = recentTrail[i - 1];
        const p1 = recentTrail[i];
        const ageRatio = Math.max(0, 1 - (nowMs - p1.t) / 480);
        ctx.strokeStyle = `rgba(56, 189, 248, ${(ageRatio * 0.75).toFixed(3)})`;
        ctx.lineWidth = Math.max(3, baseR * 0.42 * ageRatio);
        ctx.beginPath();
        ctx.moveTo(p0.x * W, p0.y * H);
        ctx.lineTo(p1.x * W, p1.y * H);
        ctx.stroke();
      }
      ctx.restore();
    }

    const px = touch.x * W;
    const py = touch.y * H;

    // 2. Onde de choc (Ripple) au moment du touché
    const sinceStart = nowMs - touch.startedAt;
    if (sinceStart >= 0 && sinceStart < 550) {
      const progress = sinceStart / 550;
      const rippleR = baseR * (0.7 + progress * 1.45);
      const rippleAlpha = Math.max(0, 1 - progress);
      ctx.save();
      ctx.strokeStyle = `rgba(250, 204, 21, ${(rippleAlpha * 0.92).toFixed(3)})`;
      ctx.lineWidth = Math.max(2.5, baseR * 0.14);
      ctx.beginPath();
      ctx.arc(px, py, rippleR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Halo actif sous le doigt tant que l'utilisateur appuie / glisse
    const fadeOutAfterRelease = touch.active ? 1 : Math.max(0, 1 - (nowMs - touch.lastMovedAt) / 260);
    if (fadeOutAfterRelease > 0.02) {
      ctx.save();
      ctx.globalAlpha = fadeOutAfterRelease;

      // Halo externe cyan
      const grad = ctx.createRadialGradient(px, py, baseR * 0.15, px, py, baseR);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      grad.addColorStop(0.45, 'rgba(34, 211, 238, 0.55)');
      grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, baseR, 0, Math.PI * 2);
      ctx.fill();

      // Anneau blanc net pour visibilité sur tout fond
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = Math.max(2, baseR * 0.1);
      ctx.beginPath();
      ctx.arc(px, py, baseR * 0.52, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }
  }
}

export class ProScreenRecorderSession {
  private screenStream: MediaStream | null = null;
  private camStream: MediaStream | null = null;
  private micStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private screenVideo: HTMLVideoElement | null = null;
  private camVideo: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private previewCanvas: HTMLCanvasElement | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private rafId: number | null = null;
  private startedAtMs = 0;
  private pausedAccumMs = 0;
  private pausedSinceMs: number | null = null;
  private stopped = false;
  private bubbleConfig: CamBubbleConfig;
  private watermarkConfig?: BrandWatermarkConfig;
  private watermarkImg: HTMLImageElement | null = null;
  private mode: RecorderMode;
  private fps: number;
  private outputFormat: 'auto' | 'mp4' | 'webm';
  private hideBrowserAddressBar: boolean;
  private captureAngle: 'full' | 'zoom_center' | 'left_half' | 'right_half';
  private autoDownload: boolean;
  private cameraDeviceId?: string;
  private micDeviceId?: string;
  private existingCamStream?: MediaStream | null;
  private ownsCamStream = true;
  private brushStrokes: BrushStroke[] = [];
  private touchIndicators: TouchIndicator[] = [];
  private touchTrackingEnabled = true;
  private appScreenCanvas: HTMLCanvasElement | null = null;
  private appScreenTimerId: number | null = null;
  private appScreenCapturing = false;
  private onStopCb?: (result: RecordedMediaResult) => void;
  private onErrorCb?: (message: string) => void;

  constructor(options: ScreenRecorderOptions) {
    this.mode = options.mode;
    this.bubbleConfig = { ...options.bubble };
    this.watermarkConfig = options.watermark ? { ...options.watermark } : undefined;
    this.loadWatermarkImage(options.watermark?.logoDataUrl);
    this.previewCanvas = options.previewCanvas || null;
    this.fps = options.fps || 30;
    this.outputFormat = options.outputFormat || 'auto';
    this.hideBrowserAddressBar = Boolean(options.hideBrowserAddressBar);
    this.captureAngle = options.captureAngle || 'full';
    this.autoDownload = options.autoDownload !== false;
    this.cameraDeviceId = options.cameraDeviceId || undefined;
    this.micDeviceId = options.micDeviceId || undefined;
    this.existingCamStream = options.existingCamStream || null;
    this.touchTrackingEnabled = options.touchTrackingEnabled !== false;
    this.brushStrokes = options.initialBrushStrokes ? [...options.initialBrushStrokes] : [];
    this.onStopCb = options.onStop;
    this.onErrorCb = options.onError;

    const dims = resolveRecorderCanvasSize(options.quality, options.aspectRatio || '16:9');
    this.canvas = document.createElement('canvas');
    this.canvas.width = dims.width;
    this.canvas.height = dims.height;
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Contexte Canvas 2D indisponible.');
    this.ctx = ctx;
  }

  public setBrushStrokes(strokes: BrushStroke[]): void {
    this.brushStrokes = strokes;
  }

  public setTouchTrackingEnabled(enabled: boolean): void {
    this.touchTrackingEnabled = enabled;
    if (!enabled) {
      this.touchIndicators = [];
    }
  }

  public pushTouchEvent(type: 'start' | 'move' | 'end', pointerId: number, normX: number, normY: number): void {
    if (!this.touchTrackingEnabled) return;
    const now = Date.now();
    const x = Math.max(0, Math.min(1, normX));
    const y = Math.max(0, Math.min(1, normY));

    if (type === 'start') {
      const existing = this.touchIndicators.find((t) => t.id === pointerId);
      if (existing) {
        existing.x = x;
        existing.y = y;
        existing.startedAt = now;
        existing.lastMovedAt = now;
        existing.active = true;
        existing.trail = [{ x, y, t: now }];
      } else {
        this.touchIndicators.push({
          id: pointerId,
          x,
          y,
          startedAt: now,
          lastMovedAt: now,
          active: true,
          trail: [{ x, y, t: now }]
        });
      }
    } else if (type === 'move') {
      const existing = this.touchIndicators.find((t) => t.id === pointerId);
      if (existing) {
        existing.x = x;
        existing.y = y;
        existing.lastMovedAt = now;
        existing.trail.push({ x, y, t: now });
        if (existing.trail.length > 24) {
          existing.trail = existing.trail.slice(-24);
        }
      }
    } else if (type === 'end') {
      const existing = this.touchIndicators.find((t) => t.id === pointerId);
      if (existing) {
        existing.x = x;
        existing.y = y;
        existing.lastMovedAt = now;
        existing.active = false;
      }
    }
  }

  private loadWatermarkImage(dataUrl?: string): void {
    if (!dataUrl) {
      this.watermarkImg = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = dataUrl;
    this.watermarkImg = img;
  }

  public updateBubbleConfig(patch: Partial<CamBubbleConfig>): void {
    this.bubbleConfig = { ...this.bubbleConfig, ...patch };
    if (
      this.bubbleConfig.enabled &&
      !this.camStream &&
      !this.stopped &&
      (this.mode === 'screen' || this.mode === 'app_screen')
    ) {
      this.startCameraBubble().catch(() => {});
    } else if (!this.bubbleConfig.enabled && this.camStream) {
      if (this.ownsCamStream) {
        this.camStream.getTracks().forEach((t) => t.stop());
      }
      this.camStream = null;
      this.camVideo = null;
    }
  }

  public updateWatermarkConfig(next: BrandWatermarkConfig): void {
    const prevLogo = this.watermarkConfig?.logoDataUrl;
    this.watermarkConfig = { ...next };
    if (next.logoDataUrl !== prevLogo) {
      this.loadWatermarkImage(next.logoDataUrl);
    }
  }

  public setPreviewCanvas(canvas: HTMLCanvasElement | null): void {
    this.previewCanvas = canvas;
  }

  private async waitVideoReady(vid: HTMLVideoElement): Promise<void> {
    if (vid.readyState >= 2 && vid.videoWidth > 0) return;
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        vid.removeEventListener('loadedmetadata', finish);
        vid.removeEventListener('canplay', finish);
        resolve();
      };
      vid.addEventListener('loadedmetadata', finish, { once: true });
      vid.addEventListener('canplay', finish, { once: true });
      setTimeout(finish, 2500);
    });
  }

  private async startCameraBubble(facingMode: 'user' | 'environment' = 'user'): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      let stream: MediaStream | null = null;
      if (
        this.existingCamStream &&
        this.existingCamStream.getVideoTracks().some((t) => t.readyState === 'live')
      ) {
        stream = this.existingCamStream;
        this.ownsCamStream = false;
      } else {
        this.ownsCamStream = true;
        const attempts: Array<MediaTrackConstraints | boolean> = [];
        if (this.cameraDeviceId) {
          attempts.push({ deviceId: { ideal: this.cameraDeviceId }, width: { ideal: 640 }, height: { ideal: 640 } });
        }
        attempts.push({ facingMode, width: { ideal: 640 }, height: { ideal: 640 } });
        attempts.push(true);

        let lastErr: any = null;
        for (const videoConstraint of attempts) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: videoConstraint,
              audio: false
            });
            break;
          } catch (err) {
            lastErr = err;
          }
        }
        if (!stream) {
          throw lastErr || new Error('Caméra introuvable');
        }
      }

      this.camStream = stream;
      const vid = document.createElement('video');
      vid.srcObject = stream;
      vid.muted = true;
      vid.playsInline = true;
      vid.autoplay = true;
      await vid.play().catch(() => {});
      await this.waitVideoReady(vid);
      this.camVideo = vid;
    } catch (err: any) {
      console.warn('[ScreenRecorder] Caméra bulle indisponible:', err);
      const msg =
        err?.name === 'NotAllowedError'
          ? 'Caméra bulle refusée par le navigateur — enregistrement de l’écran seul.'
          : err?.name === 'NotReadableError'
            ? 'Caméra déjà utilisée par une autre fenêtre — enregistrement de l’écran seul.'
            : 'Caméra bulle indisponible — enregistrement de l’écran seul.';
      this.onErrorCb?.(msg);
    }
  }

  private async captureAppScreenOnce(): Promise<void> {
    if (this.stopped || this.appScreenCapturing) return;
    this.appScreenCapturing = true;
    try {
      const mod = await import('modern-screenshot');
      const domToCanvas = mod?.domToCanvas;
      if (typeof domToCanvas === 'function' && typeof document !== 'undefined') {
        const target = document.body || document.documentElement;
        const captured = await Promise.race([
          domToCanvas(target, {
            scale: 0.5,
            width: window.innerWidth,
            height: window.innerHeight,
            skipFonts: true,
            filter: (node: Node) => {
              if (node instanceof HTMLElement) {
                if (node.getAttribute('data-nana-recorder-ignore') === 'true') return false;
              }
              return true;
            }
          } as any),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200))
        ]);
        if (!this.stopped && captured) {
          this.appScreenCanvas = captured;
        }
      }
    } catch {
      // Fallback silencieux : le canvas continue d'enregistrer le fond + pinceau + touchés
    } finally {
      this.appScreenCapturing = false;
    }
  }

  private startAppScreenCaptureLoop(): void {
    this.appScreenTimerId = window.setInterval(() => {
      this.captureAppScreenOnce();
    }, 180);
  }

  public async start(options: Pick<ScreenRecorderOptions, 'includeMic' | 'includeSystemAudio' | 'facingMode'>): Promise<void> {
    // 1. Source vidéo principale (Écran PC, Écran App/Téléphone, ou Caméra directe)
    if (this.mode === 'screen') {
      if (!isScreenCaptureSupported()) {
        throw new Error(
          'La capture d\'écran système n\'est pas supportée sur ce navigateur mobile. Utilisez le mode « Écran Téléphone » ou « Caméra directe ».'
        );
      }

      // Activer la bulle caméra AVANT getDisplayMedia tant que le geste utilisateur est frais
      if (this.bubbleConfig.enabled) {
        await this.startCameraBubble(options.facingMode || 'user');
      }

      try {
        this.screenStream = await (navigator.mediaDevices as any).getDisplayMedia({
          video: {
            frameRate: { ideal: this.fps, max: this.fps },
            width: { ideal: Math.max(1280, this.canvas.width) },
            height: { ideal: Math.max(720, this.canvas.height) }
          },
          audio: Boolean(options.includeSystemAudio)
        });
      } catch (err) {
        this.cleanup();
        throw err;
      }

      const screenVid = document.createElement('video');
      screenVid.srcObject = this.screenStream;
      screenVid.muted = true;
      screenVid.playsInline = true;
      screenVid.autoplay = true;
      await screenVid.play().catch(() => {});
      await this.waitVideoReady(screenVid);
      this.screenVideo = screenVid;

      const primaryTrack = this.screenStream?.getVideoTracks()[0];
      if (primaryTrack) {
        primaryTrack.onended = () => {
          if (!this.stopped) this.stop();
        };
      }
    } else if (this.mode === 'app_screen') {
      if (this.bubbleConfig.enabled) {
        await this.startCameraBubble(options.facingMode || 'user');
      }
      await Promise.race([
        this.captureAppScreenOnce(),
        new Promise<void>((resolve) => setTimeout(resolve, 600))
      ]);
      this.startAppScreenCaptureLoop();
    } else {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Caméra non disponible sur cet appareil.');
      }
      const videoConstraint: MediaTrackConstraints = this.cameraDeviceId
        ? {
            deviceId: { ideal: this.cameraDeviceId },
            width: { ideal: this.canvas.width },
            height: { ideal: this.canvas.height }
          }
        : {
            facingMode: options.facingMode || 'user',
            width: { ideal: this.canvas.width },
            height: { ideal: this.canvas.height }
          };
      this.screenStream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraint,
        audio: false
      });
      const camMain = document.createElement('video');
      camMain.srcObject = this.screenStream;
      camMain.muted = true;
      camMain.playsInline = true;
      camMain.autoplay = true;
      await camMain.play().catch(() => {});
      await this.waitVideoReady(camMain);
      this.screenVideo = camMain;
    }

    // 2. Mixage Audio (Micro sélectionné + Audio système)
    const audioTracks: MediaStreamTrack[] = [];
    if (options.includeMic && navigator.mediaDevices?.getUserMedia) {
      try {
        const audioConstraint: MediaTrackConstraints = {
          ...(this.micDeviceId ? { deviceId: { ideal: this.micDeviceId } } : {}),
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        };
        this.micStream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraint,
          video: false
        });
      } catch (err) {
        console.warn('[ScreenRecorder] Micro refusé/indisponible:', err);
      }
    }

    const sysAudioTracks = this.screenStream?.getAudioTracks() || [];
    const micAudioTracks = this.micStream?.getAudioTracks() || [];

    if (sysAudioTracks.length > 0 && micAudioTracks.length > 0) {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioCtx();
        this.audioCtx = ctx;
        const dest = ctx.createMediaStreamDestination();
        const sysSrc = ctx.createMediaStreamSource(new MediaStream(sysAudioTracks));
        const micSrc = ctx.createMediaStreamSource(new MediaStream(micAudioTracks));
        sysSrc.connect(dest);
        micSrc.connect(dest);
        audioTracks.push(...dest.stream.getAudioTracks());
      } catch {
        audioTracks.push(...micAudioTracks);
      }
    } else if (micAudioTracks.length > 0) {
      audioTracks.push(...micAudioTracks);
    } else if (sysAudioTracks.length > 0) {
      audioTracks.push(...sysAudioTracks);
    }

    // 3. Démarrer la boucle de rendu Canvas (Écran + Angle + Masquage barre d'adresse + Bulle Caméra)
    const renderLoop = () => {
      if (this.stopped) return;
      this.drawFrame();
      this.rafId = requestAnimationFrame(renderLoop);
    };
    this.drawFrame();
    this.rafId = requestAnimationFrame(renderLoop);

    // 4. Lancer MediaRecorder sur le flux composité
    const canvasStream = this.canvas.captureStream(this.fps);
    const composedStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioTracks
    ]);

    const hasAudio = audioTracks.length > 0;
    const webmCandidates = hasAudio
      ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mp4Candidates = hasAudio
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4']
      : ['video/mp4;codecs=avc1.42E01E', 'video/mp4'];

    const mimeCandidates =
      this.outputFormat === 'mp4'
        ? [...mp4Candidates, ...webmCandidates]
        : [...webmCandidates, ...mp4Candidates];

    const mimeType =
      mimeCandidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ||
      '';

    this.chunks = [];
    this.startedAtMs = Date.now();
    this.pausedAccumMs = 0;
    this.pausedSinceMs = null;

    const bitrate = Math.max(this.canvas.width, this.canvas.height) >= 1920 ? 5_200_000 : 3_200_000;
    let rec: MediaRecorder;
    try {
      rec = mimeType
        ? new MediaRecorder(composedStream, { mimeType, videoBitsPerSecond: bitrate })
        : new MediaRecorder(composedStream, { videoBitsPerSecond: bitrate });
    } catch {
      rec = new MediaRecorder(composedStream);
    }
    this.recorder = rec;

    rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        this.chunks.push(e.data);
      }
    };

    rec.onstop = () => {
      const totalMs = Math.max(
        500,
        Date.now() - this.startedAtMs - this.pausedAccumMs - (this.pausedSinceMs ? Date.now() - this.pausedSinceMs : 0)
      );
      const durationSec = Number((totalMs / 1000).toFixed(1));
      const actualMime = rec.mimeType || mimeType || 'video/webm';
      const cleanMime = actualMime.includes('mp4') ? 'video/mp4' : 'video/webm';
      const ext = cleanMime === 'video/mp4' ? 'mp4' : 'webm';
      const blob = new Blob(this.chunks, { type: cleanMime });

      if (blob.size === 0) {
        this.cleanup();
        this.onErrorCb?.('Enregistrement vide (0 octet). Vérifiez les autorisations ou essayez un autre format.');
        return;
      }

      const filename = `nana-enregistrement-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${ext}`;
      const file = new File([blob], filename, { type: cleanMime });
      const url = URL.createObjectURL(blob);

      if (this.autoDownload) {
        triggerDirectDownload(blob, filename);
      }

      this.cleanup();
      this.onStopCb?.({
        file,
        blob,
        url,
        mimeType: cleanMime,
        durationSec,
        sizeBytes: blob.size
      });
    };

    rec.onerror = (ev: any) => {
      this.onErrorCb?.(ev?.error?.message || 'Erreur lors de l\'enregistrement vidéo.');
      this.stop();
    };

    rec.start(250);
  }

  private drawFrame(): void {
    const W = this.canvas.width;
    const H = this.canvas.height;
    const ctx = this.ctx;

    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, W, H);

    // 1. Source principale avec gestion du masquage barre d'adresse & de l'angle de capture
    const mainVid = this.screenVideo;
    if (this.mode === 'app_screen' && this.appScreenCanvas) {
      const sw = this.appScreenCanvas.width;
      const sh = this.appScreenCanvas.height;
      if (sw > 0 && sh > 0) {
        const useCover = this.canvas.width <= this.canvas.height || this.captureAngle !== 'full';
        const scale = useCover ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh);
        const dw = sw * scale;
        const dh = sh * scale;
        const dx = (W - dw) / 2;
        const dy = (H - dh) / 2;
        ctx.drawImage(this.appScreenCanvas, 0, 0, sw, sh, dx, dy, dw, dh);
      }
    } else if (mainVid && mainVid.readyState >= 2 && mainVid.videoWidth > 0 && mainVid.videoHeight > 0) {
      const vw = mainVid.videoWidth;
      const vh = mainVid.videoHeight;

      // Rognage haut optionnel (~10%) pour masquer la barre d'adresse / onglets du navigateur
      const topCropPx = this.mode === 'screen' && this.hideBrowserAddressBar ? Math.round(vh * 0.1) : 0;
      let sx = 0;
      let sy = topCropPx;
      let sw = vw;
      let sh = Math.max(100, vh - topCropPx);

      // Angle de capture
      if (this.captureAngle === 'zoom_center') {
        const zoom = 1.28;
        const newW = sw / zoom;
        const newH = sh / zoom;
        sx += (sw - newW) / 2;
        sy += (sh - newH) / 2;
        sw = newW;
        sh = newH;
      } else if (this.captureAngle === 'left_half') {
        sw = sw / 2;
      } else if (this.captureAngle === 'right_half') {
        sx += sw / 2;
        sw = sw / 2;
      }

      // Adaptation propre (contain pour 16:9, cover élégant si angle zoomé ou format vertical/carré)
      const useCover = this.canvas.width <= this.canvas.height || this.captureAngle !== 'full';
      const scale = useCover ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      const dx = (W - dw) / 2;
      const dy = (H - dh) / 2;

      ctx.save();
      if (this.mode === 'camera' && this.bubbleConfig.mirror) {
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(mainVid, sx, sy, sw, sh, dx, dy, dw, dh);
      ctx.restore();
    }

    // 2. Bulle Caméra PiP (Rond ou Carré arrondi) si activée en mode écran (PC ou Téléphone)
    if (
      (this.mode === 'screen' || this.mode === 'app_screen') &&
      this.bubbleConfig.enabled &&
      this.camVideo &&
      this.camVideo.readyState >= 2 &&
      this.camVideo.videoWidth > 0
    ) {
      const bubbleSize = Math.round((W * Math.max(12, Math.min(36, this.bubbleConfig.sizePct))) / 100);
      const margin = Math.round(W * 0.025);
      let bx = margin;
      let by = H - bubbleSize - margin;

      if (this.bubbleConfig.corner === 'top-left') {
        bx = margin;
        by = margin;
      } else if (this.bubbleConfig.corner === 'top-right') {
        bx = W - bubbleSize - margin;
        by = margin;
      } else if (this.bubbleConfig.corner === 'bottom-right') {
        bx = W - bubbleSize - margin;
        by = H - bubbleSize - margin;
      }

      const cx = bx + bubbleSize / 2;
      const cy = by + bubbleSize / 2;
      const radius = this.bubbleConfig.shape === 'circle' ? bubbleSize / 2 : Math.round(bubbleSize * 0.14);

      ctx.save();
      // Ombre portée élégante
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;

      ctx.beginPath();
      if (this.bubbleConfig.shape === 'circle') {
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      } else {
        ctx.roundRect(bx, by, bubbleSize, bubbleSize, radius);
      }
      ctx.closePath();
      ctx.fillStyle = '#0F172A';
      ctx.fill();

      // Clip & dessin caméra en mode cover centré
      ctx.shadowColor = 'transparent';
      ctx.clip();

      const cw = this.camVideo.videoWidth;
      const ch = this.camVideo.videoHeight;
      const cScale = Math.max(bubbleSize / cw, bubbleSize / ch);
      const drawW = cw * cScale;
      const drawH = ch * cScale;
      const drawX = cx - drawW / 2;
      const drawY = cy - drawH / 2;

      if (this.bubbleConfig.mirror) {
        ctx.translate(cx * 2, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(this.camVideo, drawX, drawY, drawW, drawH);
      ctx.restore();

      // Bordure pro lumineuse autour de la bulle
      ctx.save();
      ctx.beginPath();
      if (this.bubbleConfig.shape === 'circle') {
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      } else {
        ctx.roundRect(bx, by, bubbleSize, bubbleSize, radius);
      }
      ctx.closePath();
      ctx.lineWidth = Math.max(3, Math.round(W * 0.0032));
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.stroke();
      ctx.restore();
    }

    // 2B. Tracés du Pinceau Multicolore + Suivi des Touchés du Doigt
    const nowMs = Date.now();
    if (this.brushStrokes.length > 0) {
      drawBrushStrokesOnCanvas(ctx, W, H, this.brushStrokes, nowMs);
      this.brushStrokes = this.brushStrokes.filter((s) => !s.laserFade || nowMs - s.createdAt <= 2650);
    }
    if (this.touchTrackingEnabled && this.touchIndicators.length > 0) {
      drawTouchTrackingOnCanvas(ctx, W, H, this.touchIndicators, nowMs);
      this.touchIndicators = this.touchIndicators.filter(
        (t) => t.active || nowMs - t.lastMovedAt < 650
      );
    }

    // 2C. Signature & Marque (Filigrane Live sur chaque image enregistrée)
    drawBrandWatermarkOnCanvas(ctx, W, H, this.watermarkConfig, this.watermarkImg);

    // 3. Miroir dans le canvas d'aperçu UI si fourni (respecte le ratio 9:16 / 16:9 / 1:1)
    if (this.previewCanvas) {
      const pCtx = this.previewCanvas.getContext('2d');
      if (pCtx) {
        const targetPreviewW = W > H ? 640 : W === H ? 480 : 360;
        const targetPreviewH = Math.round((targetPreviewW * H) / W);
        if (this.previewCanvas.width !== targetPreviewW || this.previewCanvas.height !== targetPreviewH) {
          this.previewCanvas.width = targetPreviewW;
          this.previewCanvas.height = targetPreviewH;
        }
        pCtx.drawImage(this.canvas, 0, 0, this.previewCanvas.width, this.previewCanvas.height);
      }
    }
  }

  public pause(): void {
    if (this.recorder && this.recorder.state === 'recording') {
      this.recorder.pause();
      this.pausedSinceMs = Date.now();
    }
  }

  public resume(): void {
    if (this.recorder && this.recorder.state === 'paused') {
      if (this.pausedSinceMs) {
        this.pausedAccumMs += Date.now() - this.pausedSinceMs;
        this.pausedSinceMs = null;
      }
      this.recorder.resume();
    }
  }

  public async takeScreenshotPng(): Promise<string> {
    this.drawFrame();
    const blob = await new Promise<Blob | null>((resolve) =>
      this.canvas.toBlob((b) => resolve(b), 'image/png', 1)
    );
    if (!blob) throw new Error('Impossible de générer la capture d\'image.');
    const filename = `nana-capture-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
    triggerDirectDownload(blob, filename);
    return filename;
  }

  public stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.appScreenTimerId !== null) {
      window.clearInterval(this.appScreenTimerId);
      this.appScreenTimerId = null;
    }
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        if (this.recorder.state === 'recording') {
          try {
            this.recorder.requestData();
          } catch {}
        }
        this.recorder.stop();
      } catch {
        this.cleanup();
      }
    } else {
      this.cleanup();
    }
  }

  private cleanup(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.appScreenTimerId !== null) {
      window.clearInterval(this.appScreenTimerId);
      this.appScreenTimerId = null;
    }
    this.appScreenCanvas = null;
    this.screenStream?.getTracks().forEach((t) => t.stop());
    if (this.ownsCamStream) {
      this.camStream?.getTracks().forEach((t) => t.stop());
    }
    this.micStream?.getTracks().forEach((t) => t.stop());
    this.audioCtx?.close().catch(() => {});
    this.screenStream = null;
    this.camStream = null;
    this.micStream = null;
    this.audioCtx = null;
    this.screenVideo = null;
    this.camVideo = null;
  }
}

/**
 * Capture d'écran image unique (.PNG) en 1 clic (sans démarrer d'enregistrement vidéo)
 * avec téléchargement immédiat sur l'ordinateur.
 */
export async function captureOneShotScreenPng(
  bubble?: CamBubbleConfig,
  watermark?: BrandWatermarkConfig
): Promise<{ filename: string; dataUrl: string }> {
  if (!isScreenCaptureSupported()) {
    throw new Error('La capture d\'écran instantanée nécessite un navigateur sur ordinateur.');
  }

  let camStream: MediaStream | null = null;
  if (bubble?.enabled && navigator.mediaDevices?.getUserMedia) {
    try {
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 640 }, facingMode: 'user' },
        audio: false
      });
    } catch {
      try {
        camStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      } catch {
        camStream = null;
      }
    }
  }

  let stream: MediaStream;
  try {
    stream = await (navigator.mediaDevices as any).getDisplayMedia({
      video: { width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false
    });
  } catch (err) {
    camStream?.getTracks().forEach((t) => t.stop());
    throw err;
  }

  try {
    const vid = document.createElement('video');
    vid.srcObject = stream;
    vid.muted = true;
    vid.playsInline = true;
    await vid.play().catch(() => {});
    await new Promise((r) => setTimeout(r, 250));

    const W = vid.videoWidth || 1280;
    const H = vid.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponible');
    ctx.drawImage(vid, 0, 0, W, H);

    if (bubble?.enabled && camStream) {
      try {
        const cv = document.createElement('video');
        cv.srcObject = camStream;
        cv.muted = true;
        cv.playsInline = true;
        await cv.play().catch(() => {});
        await new Promise((r) => setTimeout(r, 250));

        const size = Math.round((W * Math.max(12, Math.min(36, bubble.sizePct))) / 100);
        const margin = Math.round(W * 0.025);
        let bx = margin;
        let by = H - size - margin;
        if (bubble.corner === 'top-left') { bx = margin; by = margin; }
        else if (bubble.corner === 'top-right') { bx = W - size - margin; by = margin; }
        else if (bubble.corner === 'bottom-right') { bx = W - size - margin; by = H - size - margin; }

        const cx = bx + size / 2;
        const cy = by + size / 2;
        const radius = bubble.shape === 'circle' ? size / 2 : Math.round(size * 0.14);

        ctx.save();
        ctx.beginPath();
        if (bubble.shape === 'circle') ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        else ctx.roundRect(bx, by, size, size, radius);
        ctx.closePath();
        ctx.clip();
        const cScale = Math.max(size / (cv.videoWidth || 640), size / (cv.videoHeight || 640));
        const dw = (cv.videoWidth || 640) * cScale;
        const dh = (cv.videoHeight || 640) * cScale;
        if (bubble.mirror) {
          ctx.translate(cx * 2, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(cv, cx - dw / 2, cy - dh / 2, dw, dh);
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        if (bubble.shape === 'circle') ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        else ctx.roundRect(bx, by, size, size, radius);
        ctx.closePath();
        ctx.lineWidth = Math.max(3, Math.round(W * 0.0032));
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.stroke();
        ctx.restore();
      } catch {}
    }

    if (watermark?.enabled) {
      let wmImg: HTMLImageElement | null = null;
      if (watermark.logoDataUrl) {
        wmImg = await new Promise<HTMLImageElement | null>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = watermark.logoDataUrl!;
        });
      }
      drawBrandWatermarkOnCanvas(ctx, W, H, watermark, wmImg);
    }

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png', 1));
    if (!blob) throw new Error('Échec de création de l\'image PNG.');
    const filename = `nana-capture-ecran-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
    triggerDirectDownload(blob, filename);
    const dataUrl = URL.createObjectURL(blob);
    return { filename, dataUrl };
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    camStream?.getTracks().forEach((t) => t.stop());
  }
}
