import type { Mode, Theme } from './portfolio';

export function systemMode(): Mode {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
export function initialMode(): Mode {
  try {
    const saved = localStorage.getItem('portfolio-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* La preferencia es opcional. */ }
  return systemMode();
}
export function configuredMode(theme: Theme): Mode {
  if (theme.allowToggle) {
    try {
      const saved = localStorage.getItem('portfolio-theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch { /* Se usa la configuración. */ }
  }
  return theme.defaultMode === 'system' ? systemMode() : theme.defaultMode;
}
export function applyTheme(theme: Theme, mode: Mode) {
  const root = document.documentElement;
  const colors = theme[mode];
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
  for (const [variable, value] of Object.entries({
    bg: colors.background, text: colors.text, surface: colors.surface, accent: colors.accent,
    muted: `color-mix(in srgb, ${colors.text} 72%, ${colors.background})`,
    border: `color-mix(in srgb, ${colors.text} 22%, ${colors.background})`,
    soft: `color-mix(in srgb, ${colors.surface} 80%, ${colors.accent})`,
  })) root.style.setProperty(`--${variable}`, value);
  const rgb = colors.accent.slice(1).match(/../g)!.map((part) => parseInt(part, 16));
  const brightness = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
  root.style.setProperty('--button-text', brightness > 150 ? '#111713' : '#FFFFFF');
  root.style.color = colors.text;
  root.style.backgroundColor = colors.background;
}
export function rememberMode(mode: Mode) {
  try { localStorage.setItem('portfolio-theme', mode); } catch { /* Es opcional. */ }
}
