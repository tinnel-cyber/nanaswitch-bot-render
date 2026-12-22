export type PosColorTheme = 'royal-white' | 'dark-blue';

export const POS_COLOR_THEME_STORAGE_KEY = 'nana_pos_color_theme';

export function getSavedPosColorTheme(): PosColorTheme {
  if (typeof window === 'undefined') return 'royal-white';
  try {
    const saved = localStorage.getItem(POS_COLOR_THEME_STORAGE_KEY);
    if (saved === 'royal-white' || saved === 'dark-blue') {
      return saved;
    }
  } catch {}
  return 'royal-white';
}

export function savePosColorTheme(theme: PosColorTheme): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(POS_COLOR_THEME_STORAGE_KEY, theme);
  } catch {}
}
