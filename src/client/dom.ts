export type CopyState = "idle" | "copied" | "error";

interface TransientFeedbackOptions {
  readonly target: HTMLElement;
  readonly apply: (state: CopyState) => void;
  readonly durationMs?: number;
}

const transientTimers = new WeakMap<object, number>();

export function isPlainPrimaryClick(event: MouseEvent): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator.clipboard?.writeText !== "function") {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Schedules a reset callback for a transient UI state, always cancelling any
 * prior pending timer for the same key before registering the new one.
 */
export function scheduleTransientReset(
  key: object,
  onReset: () => void,
  durationMs = 1500,
): void {
  const existing = transientTimers.get(key);
  if (existing !== undefined) {
    window.clearTimeout(existing);
  }
  const timer = window.setTimeout(() => {
    transientTimers.delete(key);
    onReset();
  }, durationMs);
  transientTimers.set(key, timer);
}

export function showTransientCopyFeedback(
  state: Exclude<CopyState, "idle">,
  options: TransientFeedbackOptions,
): void {
  options.apply(state);
  scheduleTransientReset(
    options.target,
    () => options.apply("idle"),
    options.durationMs ?? 1500,
  );
}

export function decodeHashFragment(
  hash: string | null | undefined,
): string | null {
  if (!hash?.startsWith("#")) return null;
  const raw = hash.slice(1);
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function scrollToTopSmooth(): void {
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  window.scrollTo({
    top: 0,
    behavior: reducedMotion ? "instant" : "smooth",
  });
}
