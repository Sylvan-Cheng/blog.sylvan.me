import { THEME_STORAGE_KEY } from "@/config";

type Theme = "light" | "dark";

function isTheme(value: string | null | undefined): value is Theme {
  return value === "light" || value === "dark";
}

function readStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null;
  }
}

function writeStoredTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage write failures in restricted environments.
  }
}

let currentTheme: Theme =
  document.documentElement.dataset.theme === "dark" ? "dark" : "light";
let activeTransition: ViewTransition | null = null;

function reflectTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;

  const meta = document.querySelector<HTMLMetaElement>(
    "meta[name='theme-color']",
  );
  const color =
    theme === "dark" ? meta?.dataset.darkColor : meta?.dataset.lightColor;
  if (meta && color) {
    meta.setAttribute("content", color);
  }

  for (const button of document.querySelectorAll<HTMLElement>(
    "[data-theme-set]",
  )) {
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.themeSet === theme),
    );
  }

  for (const toggle of document.querySelectorAll<HTMLElement>(
    "[data-theme-toggle]",
  )) {
    const base = toggle.dataset.labelBase;
    const modeLabel =
      theme === "dark" ? toggle.dataset.labelDark : toggle.dataset.labelLight;
    if (base && modeLabel) {
      const fullLabel = `${base} (${modeLabel})`;
      toggle.setAttribute("aria-label", fullLabel);
      toggle.setAttribute("title", fullLabel);
    }
  }
}

function applyTheme(theme: Theme, persist: boolean, animate = false): void {
  const changed = theme !== currentTheme;
  currentTheme = theme;
  if (persist) writeStoredTheme(theme);

  const canTransition =
    animate &&
    changed &&
    typeof document.startViewTransition === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (canTransition) {
    activeTransition?.skipTransition();
    const transition = document.startViewTransition(() => {
      reflectTheme(theme);
    });
    activeTransition = transition;
    transition.finished.finally(() => {
      if (activeTransition === transition) activeTransition = null;
    });
    return;
  }

  activeTransition?.skipTransition();
  activeTransition = null;
  reflectTheme(theme);
}

function resolvePointerTarget(event: MouseEvent): Element | null {
  const rawTarget = event.target;
  if (!(rawTarget instanceof Element)) return null;
  if (rawTarget === document.documentElement && event.detail > 0) {
    return document.elementFromPoint(event.clientX, event.clientY) ?? rawTarget;
  }
  return rawTarget;
}

// Skip any in-flight View Transition on pointer interaction and prevent rapid
// multi-clicking the theme controls from spilling selection onto nearby text.
document.addEventListener(
  "mousedown",
  (event) => {
    if (activeTransition) {
      activeTransition.skipTransition();
      activeTransition = null;
    }
    if (event.detail <= 1) return;
    const target = resolvePointerTarget(event);
    if (target?.closest("[data-theme-toggle], [data-theme-set]")) {
      event.preventDefault();
    }
  },
  { capture: true },
);

document.addEventListener("click", (event) => {
  const target = resolvePointerTarget(event);
  if (!target) return;

  const setButton = target.closest<HTMLElement>("[data-theme-set]");
  if (setButton) {
    const requested = setButton.dataset.themeSet;
    if (isTheme(requested)) {
      applyTheme(requested, true, true);
    }
    return;
  }

  if (target.closest("[data-theme-toggle]")) {
    applyTheme(currentTheme === "dark" ? "light" : "dark", true, true);
  }
});

window
  .matchMedia("(prefers-color-scheme: dark)")
  .addEventListener("change", (event) => {
    if (readStoredTheme() !== null) return;
    applyTheme(event.matches ? "dark" : "light", false);
  });

window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  const stored = readStoredTheme();
  const nextTheme: Theme =
    stored ??
    (window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light");
  if (nextTheme !== currentTheme) {
    applyTheme(nextTheme, false);
  }
});

reflectTheme(currentTheme);
