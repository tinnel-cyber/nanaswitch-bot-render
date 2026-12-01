import React from 'react';

export type FunnelDeviceMode = 'desktop' | 'tablet' | 'mobile';

export interface FunnelPixelStyle {
  // Layout & Grille
  columns?: 1 | 2 | 3 | 4;
  gapPx?: number;
  maxWidth?: string;
  minHeightPx?: number;

  // Box Model (px)
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  marginTop?: number;
  marginBottom?: number;

  // Typographie
  fontSizePx?: number;
  fontWeight?: string;
  lineHeight?: number;
  letterSpacingPx?: number;
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;

  // Fond, Bordures & Effets
  bgType?: 'inherit' | 'solid' | 'gradient' | 'image';
  bgColor?: string;
  bgGradient?: string;
  bgImageUrl?: string;
  borderWidthPx?: number;
  borderColor?: string;
  borderStyle?: 'solid' | 'dashed' | 'dotted';
  borderRadiusPx?: number;
  shadow?: 'none' | 'sm' | 'md' | 'xl' | 'glow';
  opacity?: number;

  // Visibilité par appareil
  hideOnDesktop?: boolean;
  hideOnTablet?: boolean;
  hideOnMobile?: boolean;

  // CSS Additionnel scopé (Elementor Pro : supporte `selector { ... }`)
  customCss?: string;

  // Surcharges par appareil (Tablet / Mobile)
  responsiveOverrides?: {
    tablet?: Partial<FunnelPixelStyle>;
    mobile?: Partial<FunnelPixelStyle>;
  };
}

const SHADOW_MAP: Record<string, string> = {
  none: 'none',
  sm: '0 2px 8px rgba(0,0,0,0.12)',
  md: '0 8px 24px rgba(0,0,0,0.22)',
  xl: '0 20px 50px rgba(0,0,0,0.38)',
  glow: '0 0 36px rgba(245, 158, 11, 0.35)',
};

export function mergeDevicePixelStyle(
  pixelStyle?: FunnelPixelStyle,
  device: FunnelDeviceMode = 'desktop'
): FunnelPixelStyle {
  if (!pixelStyle) return {};
  if (device === 'tablet' && pixelStyle.responsiveOverrides?.tablet) {
    return { ...pixelStyle, ...pixelStyle.responsiveOverrides.tablet };
  }
  if (device === 'mobile' && pixelStyle.responsiveOverrides?.mobile) {
    return { ...pixelStyle, ...pixelStyle.responsiveOverrides.mobile };
  }
  return pixelStyle;
}

export function isBlockHiddenForDevice(
  pixelStyle?: FunnelPixelStyle,
  device: FunnelDeviceMode = 'desktop'
): boolean {
  if (!pixelStyle) return false;
  if (device === 'desktop' && pixelStyle.hideOnDesktop) return true;
  if (device === 'tablet' && pixelStyle.hideOnTablet) return true;
  if (device === 'mobile' && pixelStyle.hideOnMobile) return true;
  return false;
}

export function computeBlockContainerStyle(
  pixelStyle?: FunnelPixelStyle,
  device: FunnelDeviceMode = 'desktop'
): React.CSSProperties {
  const s = mergeDevicePixelStyle(pixelStyle, device);
  const css: React.CSSProperties = {};

  if (s.maxWidth && s.maxWidth !== '100%') {
    css.maxWidth = s.maxWidth;
    css.marginLeft = 'auto';
    css.marginRight = 'auto';
  }
  if (typeof s.minHeightPx === 'number' && s.minHeightPx > 0) {
    css.minHeight = `${s.minHeightPx}px`;
  }
  if (typeof s.paddingTop === 'number') css.paddingTop = `${s.paddingTop}px`;
  if (typeof s.paddingRight === 'number') css.paddingRight = `${s.paddingRight}px`;
  if (typeof s.paddingBottom === 'number') css.paddingBottom = `${s.paddingBottom}px`;
  if (typeof s.paddingLeft === 'number') css.paddingLeft = `${s.paddingLeft}px`;
  if (typeof s.marginTop === 'number') css.marginTop = `${s.marginTop}px`;
  if (typeof s.marginBottom === 'number') css.marginBottom = `${s.marginBottom}px`;

  if (typeof s.fontSizePx === 'number' && s.fontSizePx > 0) css.fontSize = `${s.fontSizePx}px`;
  if (s.fontWeight) css.fontWeight = s.fontWeight as any;
  if (typeof s.lineHeight === 'number' && s.lineHeight > 0) css.lineHeight = s.lineHeight;
  if (typeof s.letterSpacingPx === 'number') css.letterSpacing = `${s.letterSpacingPx}px`;
  if (s.textAlign) css.textAlign = s.textAlign;
  if (s.textColor) css.color = s.textColor;

  if (s.bgType === 'solid' && s.bgColor) {
    css.backgroundColor = s.bgColor;
    css.backgroundImage = 'none';
  } else if (s.bgType === 'gradient' && s.bgGradient) {
    css.backgroundImage = s.bgGradient;
  } else if (s.bgType === 'image' && s.bgImageUrl) {
    css.backgroundImage = `url("${s.bgImageUrl}")`;
    css.backgroundSize = 'cover';
    css.backgroundPosition = 'center';
  }

  if (typeof s.borderWidthPx === 'number' && s.borderWidthPx > 0) {
    css.borderWidth = `${s.borderWidthPx}px`;
    css.borderStyle = s.borderStyle || 'solid';
    css.borderColor = s.borderColor || 'rgba(148, 163, 184, 0.35)';
  }
  if (typeof s.borderRadiusPx === 'number' && s.borderRadiusPx >= 0) {
    css.borderRadius = `${s.borderRadiusPx}px`;
  }
  if (s.shadow && SHADOW_MAP[s.shadow]) {
    css.boxShadow = SHADOW_MAP[s.shadow];
  }
  if (typeof s.opacity === 'number' && s.opacity < 100) {
    css.opacity = Math.max(0.1, Math.min(1, s.opacity / 100));
  }

  return css;
}

export function compileScopedCustomCss(scopeSelector: string, rawCss?: string): string {
  if (!rawCss || !rawCss.trim()) return '';
  const cleaned = rawCss
    .replace(/<\/?style[^>]*>/gi, '')
    .replace(/<\/?script[^>]*>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/expression\s*\(/gi, '');

  const hasBraces = cleaned.includes('{') && cleaned.includes('}');
  if (!hasBraces) {
    return `${scopeSelector} {\n${cleaned}\n}`;
  }
  return cleaned.replace(/\bselector\b/g, scopeSelector);
}
