/**
 * @file nativeScreenRecorderBridge.ts
 * @description Pont natif pour l'enregistreur d'écran intégré des téléphones (Capacitor Android MediaProjection)
 * + détection intelligente de la plateforme mobile (Android / iOS / Desktop).
 */

import { Capacitor, registerPlugin } from '@capacitor/core';

export interface NativeScreenRecorderStartOptions {
  quality?: '720p' | '1080p';
  includeMic?: boolean;
}

export interface NativeScreenRecorderStopResult {
  filePath?: string;
  base64Data?: string;
  mimeType?: string;
  durationSec?: number;
}

interface NanaScreenRecorderPlugin {
  isSupported(): Promise<{ supported: boolean }>;
  startRecording(options: NativeScreenRecorderStartOptions): Promise<{ started: boolean }>;
  stopRecording(): Promise<NativeScreenRecorderStopResult>;
}

const NanaScreenRecorder = registerPlugin<NanaScreenRecorderPlugin>('NanaScreenRecorder');

export function isCapacitorNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function detectMobileOs(): 'android' | 'ios' | 'desktop' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'android';
  if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  return 'desktop';
}

export function isMobileViewportOrTouch(): boolean {
  const os = detectMobileOs();
  if (os === 'android' || os === 'ios') return true;
  if (typeof window !== 'undefined' && window.innerWidth <= 768 && ('ontouchstart' in window || navigator.maxTouchPoints > 0)) {
    return true;
  }
  return false;
}

export async function isNativePhoneRecorderReady(): Promise<boolean> {
  if (!isCapacitorNativeAndroid()) return false;
  try {
    const res = await NanaScreenRecorder.isSupported();
    return Boolean(res?.supported);
  } catch {
    return false;
  }
}

export async function startNativePhoneScreenRecording(
  options: NativeScreenRecorderStartOptions = {}
): Promise<boolean> {
  if (!isCapacitorNativeAndroid()) {
    throw new Error('Plugin natif Android indisponible sur navigateur web.');
  }
  const res = await NanaScreenRecorder.startRecording({
    quality: options.quality || '720p',
    includeMic: options.includeMic !== false
  });
  return Boolean(res?.started);
}

export async function stopNativePhoneScreenRecording(): Promise<{
  file: File;
  blob: Blob;
  url: string;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
}> {
  const res = await NanaScreenRecorder.stopRecording();
  const mimeType = res?.mimeType || 'video/mp4';

  let blob: Blob;
  if (res?.base64Data) {
    const binary = atob(res.base64Data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    blob = new Blob([bytes], { type: mimeType });
  } else if (res?.filePath) {
    const webPath = Capacitor.convertFileSrc(res.filePath);
    const resp = await fetch(webPath);
    blob = await resp.blob();
  } else {
    throw new Error('Aucune vidéo retournée par l\'enregistreur natif du téléphone.');
  }

  const filename = `nana-ecran-mobile-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.mp4`;
  const file = new File([blob], filename, { type: mimeType });
  const url = URL.createObjectURL(blob);

  return {
    file,
    blob,
    url,
    mimeType,
    durationSec: Number(res?.durationSec || 0),
    sizeBytes: blob.size
  };
}
