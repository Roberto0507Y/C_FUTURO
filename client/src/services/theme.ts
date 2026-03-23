export type ThemeMode = "light" | "dark";

const KEY = "lms_theme";
const EVENT = "theme:changed";

function systemPrefersDark() {
  return typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function getTheme(): ThemeMode {
  const stored = (typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null) as ThemeMode | null;
  if (stored === "light" || stored === "dark") return stored;
  return systemPrefersDark() ? "dark" : "light";
}

export function applyTheme(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === "dark") root.classList.add("dark");
  else root.classList.remove("dark");
  // Helps form controls in some browsers
  root.style.colorScheme = mode;
}

export function setTheme(mode: ThemeMode) {
  localStorage.setItem(KEY, mode);
  applyTheme(mode);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { mode } }));
}

export function initTheme() {
  applyTheme(getTheme());

  // If user has never chosen a theme, react to system changes
  const stored = localStorage.getItem(KEY);
  if (stored === "light" || stored === "dark") return;

  if (window.matchMedia) {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(getTheme());
    try {
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    } catch {
      // Safari fallback
      mq.addListener(onChange);
      return () => mq.removeListener(onChange);
    }
  }

  return undefined;
}

export function subscribeTheme(cb: (mode: ThemeMode) => void) {
  const onCustom = (e: Event) => {
    const ce = e as CustomEvent;
    const mode = (ce.detail && ce.detail.mode) as ThemeMode;
    if (mode === "light" || mode === "dark") cb(mode);
  };

  window.addEventListener(EVENT, onCustom);
  return () => window.removeEventListener(EVENT, onCustom);
}
