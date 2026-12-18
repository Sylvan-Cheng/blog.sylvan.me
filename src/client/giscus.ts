const GISCUS_ORIGIN = "https://giscus.app";
const GISCUS_ROOT_MARGIN = "1600px 0px";
const GISCUS_IDLE_TIMEOUT_MS = 2500;
const GISCUS_FALLBACK_DELAY_MS = 1500;

const GISCUS_ATTRIBUTES = [
  "repo",
  "repoId",
  "category",
  "categoryId",
  "mapping",
  "term",
  "strict",
  "reactionsEnabled",
  "emitMetadata",
  "inputPosition",
  "lang",
] as const;

type GiscusState = "loading" | "ready" | "error";

interface NetworkInformationLike {
  readonly saveData?: boolean;
}

function shouldSkipIdlePreload(): boolean {
  const connection = (
    navigator as Navigator & { connection?: NetworkInformationLike }
  ).connection;
  return connection?.saveData === true;
}

function isCustomThemeOrigin(themeUrl: string): boolean {
  try {
    return window.location.origin === new URL(themeUrl).origin;
  } catch {
    return false;
  }
}

function resolveTheme(host: HTMLElement): string | undefined {
  const isDark = document.documentElement.dataset.theme === "dark";
  const custom = isDark ? host.dataset.darkTheme : host.dataset.lightTheme;
  const fallback = isDark
    ? host.dataset.fallbackDarkTheme
    : host.dataset.fallbackLightTheme;
  if (custom && isCustomThemeOrigin(custom)) {
    return custom;
  }
  return fallback ?? custom;
}

function setSectionState(
  section: HTMLElement | null,
  status: HTMLElement | null,
  state: GiscusState | null,
  message = "",
): void {
  if (section) {
    if (state) {
      section.dataset.giscusState = state;
    } else {
      delete section.dataset.giscusState;
    }
  }
  if (!status) return;
  if (state === "error") {
    status.setAttribute("role", "status");
  } else {
    status.removeAttribute("role");
  }
  if (state === "loading" || state === "error") {
    status.textContent = message;
    status.hidden = message.length === 0;
  } else {
    status.hidden = true;
  }
}

function mountGiscus(
  host: HTMLElement,
  section: HTMLElement | null,
  status: HTMLElement | null,
): void {
  const initialTheme = resolveTheme(host);
  if (!initialTheme) {
    setSectionState(section, status, null);
    return;
  }

  const script = document.createElement("script");
  script.src = `${GISCUS_ORIGIN}/client.js`;
  script.async = true;
  script.crossOrigin = "anonymous";
  script.dataset.theme = initialTheme;

  for (const key of GISCUS_ATTRIBUTES) {
    const value = host.dataset[key];
    if (value !== undefined) {
      script.dataset[key] = value;
    }
  }

  let lastTheme = initialTheme;

  const syncTheme = (): void => {
    const theme = resolveTheme(host);
    if (!theme || theme === lastTheme) return;
    const frameWindow = host.querySelector<HTMLIFrameElement>(
      "iframe.giscus-frame",
    )?.contentWindow;
    if (!frameWindow) return;
    frameWindow.postMessage(
      { giscus: { setConfig: { theme } } },
      GISCUS_ORIGIN,
    );
    lastTheme = theme;
  };

  const observer = new MutationObserver(syncTheme);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  const markReady = (): void => {
    setSectionState(section, status, "ready");
  };

  const handleReadyMessage = (event: MessageEvent): void => {
    if (event.origin !== GISCUS_ORIGIN) return;
    if (
      typeof event.data !== "object" ||
      event.data === null ||
      !("giscus" in event.data)
    ) {
      return;
    }
    syncTheme();
    markReady();
    window.removeEventListener("message", handleReadyMessage);
  };

  const markError = (): void => {
    if (section?.dataset.giscusState === "ready") return;
    observer.disconnect();
    window.removeEventListener("message", handleReadyMessage);
    host.querySelector("iframe.giscus-frame")?.remove();
    script.remove();
    setSectionState(section, status, "error", host.dataset.errorLabel ?? "");
  };

  window.addEventListener("message", handleReadyMessage);
  script.addEventListener(
    "load",
    () => {
      const frame = host.querySelector<HTMLIFrameElement>(
        "iframe.giscus-frame",
      );
      if (!frame) {
        markError();
        return;
      }
      if (!frame.classList.contains("giscus-frame--loading")) {
        markReady();
        return;
      }
      frame.addEventListener("load", markReady, { once: true });
      frame.addEventListener("error", markError, { once: true });
    },
    { once: true },
  );
  script.addEventListener("error", markError, { once: true });

  host.parentElement?.appendChild(script);
}

function initGiscus(host: HTMLElement): void {
  const section = host.closest<HTMLElement>(".giscus-section");
  const status =
    section?.querySelector<HTMLElement>("[data-giscus-status]") ?? null;
  setSectionState(section, status, "loading", host.dataset.loadingLabel ?? "");

  let mounted = false;
  let io: IntersectionObserver | undefined;
  let idleId: number | undefined;
  let timerId: number | undefined;
  let waitingForLoad = false;

  const load = (): void => {
    if (mounted) return;
    mounted = true;
    io?.disconnect();
    io = undefined;
    if (waitingForLoad) {
      window.removeEventListener("load", scheduleIdle);
      waitingForLoad = false;
    }
    if (
      idleId !== undefined &&
      typeof window.cancelIdleCallback === "function"
    ) {
      window.cancelIdleCallback(idleId);
      idleId = undefined;
    }
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      timerId = undefined;
    }
    mountGiscus(host, section, status);
  };

  const scheduleIdle = (): void => {
    waitingForLoad = false;
    if (mounted) return;
    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(load, {
        timeout: GISCUS_IDLE_TIMEOUT_MS,
      });
    } else {
      timerId = window.setTimeout(load, GISCUS_FALLBACK_DELAY_MS);
    }
  };

  const hasOAuthCallback = new URLSearchParams(window.location.search).has(
    "giscus",
  );

  if (hasOAuthCallback || !("IntersectionObserver" in window)) {
    load();
    return;
  }

  io = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        load();
      }
    },
    { rootMargin: GISCUS_ROOT_MARGIN },
  );
  io.observe(section ?? host);

  if (!shouldSkipIdlePreload()) {
    if (document.readyState === "complete") {
      scheduleIdle();
    } else {
      waitingForLoad = true;
      window.addEventListener("load", scheduleIdle, { once: true });
    }
  }
}

const giscusHost = document.querySelector<HTMLElement>("[data-giscus]");
if (giscusHost) {
  initGiscus(giscusHost);
}
