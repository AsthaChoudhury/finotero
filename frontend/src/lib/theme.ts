export const THEMES = ['classic', 'slate', 'ink', 'ink-dark'] as const;

export type ThemeName = (typeof THEMES)[number];

export const THEME_STORAGE_KEY = 'finotero:theme';
export const DEFAULT_THEME: ThemeName = 'classic';

export function isValidTheme(value: unknown): value is ThemeName {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

export function resolveInitialTheme(): ThemeName {
  if (typeof window === 'undefined') return DEFAULT_THEME;

  try {
    const queryTheme = new URLSearchParams(window.location.search).get('theme');
    if (isValidTheme(queryTheme)) {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, queryTheme);
      } catch {
        // Ignore storage write failures (e.g. private browsing restrictions)
      }
      return queryTheme;
    }
  } catch {
    // Ignore URL parsing errors
  }

  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidTheme(stored)) return stored;
  } catch {
    // Ignore storage read failures
  }

  return DEFAULT_THEME;
}

export function getTheme(): ThemeName {
  if (typeof document === 'undefined') return DEFAULT_THEME;
  const current = document.documentElement.getAttribute('data-theme');
  return isValidTheme(current) ? current : DEFAULT_THEME;
}

export function setTheme(name: unknown): ThemeName {
  if (!isValidTheme(name)) return getTheme();

  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', name);
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, name);
    } catch {
      // Ignore storage write failures
    }
  }
  return name;
}

export function initTheme(): ThemeName {
  const theme = resolveInitialTheme();
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
  return theme;
}

if (typeof document !== 'undefined') {
  initTheme();
}
