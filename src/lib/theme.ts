export const THEME_NAME = 'bezo classic';
export const AVAILABLE_THEMES = ['dark'] as const;
export type ThemeMode = (typeof AVAILABLE_THEMES)[number];

const LEGACY_THEME_CLASSES = [
  'light-mode',
  'dark-mode',
  'bazimazi-mode',
  'cato-mode',
  'pizza-mode',
  'ghast-mode',
  'buzzy-mode',
  'mint-mode',
  'orange-mode',
];

const THEME_VARIABLES = [
  '--background',
  '--foreground',
  '--card',
  '--card-foreground',
  '--popover',
  '--popover-foreground',
  '--primary',
  '--primary-foreground',
  '--secondary',
  '--secondary-foreground',
  '--muted',
  '--muted-foreground',
  '--accent',
  '--accent-foreground',
  '--border',
  '--input',
  '--ring',
  '--sidebar-background',
  '--sidebar-foreground',
  '--sidebar-accent',
  '--sidebar-accent-foreground',
  '--sidebar-border',
];

/** Restore the Minecraft tokens from index.css, including after an older saved theme. */
export function applyBezoClassicTheme(root: HTMLElement = document.documentElement) {
  root.classList.remove(...LEGACY_THEME_CLASSES);
  root.classList.add('dark-mode');
  root.style.removeProperty('color');
  root.style.setProperty('color-scheme', 'dark');
  THEME_VARIABLES.forEach((variable) => root.style.removeProperty(variable));

  localStorage.setItem('mc-theme', AVAILABLE_THEMES[0]);
  localStorage.removeItem('mc-custom-theme');
}
