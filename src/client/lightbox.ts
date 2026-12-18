import type PhotoSwipeLightbox from "photoswipe/lightbox";
import pswpCssUrl from "photoswipe/style.css?url";
import {
  ICON_CHEVRON_LEFT,
  ICON_CHEVRON_RIGHT,
  ICON_CLOSE,
  ICON_ZOOM,
  renderSvgMarkup,
} from "@/lib/icons";
import pswpThemeCssUrl from "@/styles/vendor/photoswipe.css?url";
import { isPlainPrimaryClick } from "./dom";

const GALLERY_SELECTOR = "[data-gallery]";
const LIGHTBOX_SELECTOR = "a[data-lightbox][data-pswp-width][data-pswp-height]";

interface StylesheetEntry {
  readonly link: HTMLLinkElement;
  readonly promise: Promise<void>;
}

const loadedStylesheets = new Map<string, StylesheetEntry>();
let lightboxPromise: Promise<PhotoSwipeLightbox> | null = null;
let activeInstance: PhotoSwipeLightbox | null = null;

function ensureStylesheet(href: string): Promise<void> {
  const existing = loadedStylesheets.get(href);
  if (existing) return existing.promise;

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;

  const promise = new Promise<void>((resolve, reject) => {
    link.addEventListener("load", () => resolve(), { once: true });
    link.addEventListener(
      "error",
      () => {
        link.remove();
        loadedStylesheets.delete(href);
        reject(new Error(`Failed to load stylesheet: ${href}`));
      },
      { once: true },
    );
  });

  loadedStylesheets.set(href, { link, promise });
  document.head.appendChild(link);
  return promise;
}

async function ensureStylesheets(): Promise<void> {
  // Append in strict DOM order so our unlayered theme overlay wins over vendor defaults.
  const results = await Promise.allSettled([
    ensureStylesheet(pswpCssUrl),
    ensureStylesheet(pswpThemeCssUrl),
  ]);
  const failed = results.find((result) => result.status === "rejected");
  if (failed) {
    // Clear any partially loaded pair so a subsequent retry preserves strict DOM order.
    for (const href of [pswpCssUrl, pswpThemeCssUrl]) {
      const entry = loadedStylesheets.get(href);
      if (entry) {
        entry.link.remove();
        loadedStylesheets.delete(href);
      }
    }
    throw failed.reason;
  }
}

function ensureLightbox(onInit: () => void): Promise<PhotoSwipeLightbox> {
  lightboxPromise ??= Promise.all([
    import("photoswipe/lightbox"),
    import("photoswipe"),
    ensureStylesheets(),
  ])
    .then(([{ default: Lightbox }, { default: PhotoSwipe }]) => {
      const labels = document.querySelector<HTMLTemplateElement>(
        "[data-lightbox-labels]",
      )?.dataset;
      const instance = new Lightbox({
        arrowNextSVG: renderSvgMarkup(ICON_CHEVRON_RIGHT, {
          className: "pswp__icn",
          strokeWidth: 2,
        }),
        arrowPrevSVG: renderSvgMarkup(ICON_CHEVRON_LEFT, {
          className: "pswp__icn",
          strokeWidth: 2,
        }),
        ...(labels?.close ? { closeTitle: labels.close } : {}),
        ...(labels?.zoom ? { zoomTitle: labels.zoom } : {}),
        ...(labels?.prev ? { arrowPrevTitle: labels.prev } : {}),
        ...(labels?.next ? { arrowNextTitle: labels.next } : {}),
        ...(labels?.error ? { errorMsg: labels.error } : {}),
        bgOpacity: 0.86,
        closeSVG: renderSvgMarkup(ICON_CLOSE, {
          className: "pswp__icn",
          strokeWidth: 2,
        }),
        gallery: GALLERY_SELECTOR,
        children: LIGHTBOX_SELECTOR,
        pswpModule: PhotoSwipe,
        secondaryZoomLevel: 1,
        zoomSVG: renderSvgMarkup(ICON_ZOOM, {
          className: "pswp__icn",
          strokeWidth: 2,
        }),
      });
      // Avoid using unloaded or broken <img> `src` (WebP fallback) as placeholder while AVIF/full loads.
      instance.addFilter("placeholderSrc", (src, content) => {
        const img = content.data.element?.querySelector("img");
        return img?.complete && img.naturalWidth > 0 ? src : false;
      });
      instance.init();
      activeInstance = instance;
      onInit();
      return instance;
    })
    .catch((error: unknown) => {
      lightboxPromise = null;
      throw error;
    });
  return lightboxPromise;
}

if (document.querySelector(`${GALLERY_SELECTOR} ${LIGHTBOX_SELECTOR}`)) {
  const controller = new AbortController();
  const stopBootstrap = (): void => controller.abort();
  let openSeq = 0;
  let pageHidden = false;

  window.addEventListener("pagehide", () => {
    openSeq++;
    pageHidden = true;
    activeInstance?.pswp?.destroy();
  });
  window.addEventListener("pageshow", () => {
    pageHidden = false;
  });

  const findTarget = (
    target: EventTarget | null,
  ): { link: HTMLAnchorElement; gallery: HTMLElement } | null => {
    if (!(target instanceof Element)) return null;
    const link = target.closest<HTMLAnchorElement>(LIGHTBOX_SELECTOR);
    const gallery = link?.closest<HTMLElement>(GALLERY_SELECTOR);
    return link && gallery ? { link, gallery } : null;
  };

  const warmUp = (event: Event): void => {
    if (!findTarget(event.target)) return;
    void ensureLightbox(stopBootstrap).catch(() => {});
  };

  document.addEventListener("pointerover", warmUp, {
    passive: true,
    signal: controller.signal,
  });
  document.addEventListener("focusin", warmUp, {
    signal: controller.signal,
  });
  document.addEventListener("touchstart", warmUp, {
    passive: true,
    signal: controller.signal,
  });

  document.addEventListener(
    "click",
    async (event) => {
      if (!isPlainPrimaryClick(event)) return;
      const match = findTarget(event.target);
      if (!match) return;

      event.preventDefault();

      const links = Array.from(
        match.gallery.querySelectorAll<HTMLAnchorElement>(LIGHTBOX_SELECTOR),
      );
      const index = links.indexOf(match.link);
      if (index === -1) return;

      const seq = ++openSeq;
      const initialPoint =
        event.clientX || event.clientY
          ? { x: event.clientX, y: event.clientY }
          : null;

      try {
        const lightbox = await ensureLightbox(stopBootstrap);
        if (seq !== openSeq || pageHidden) return;
        lightbox.loadAndOpen(
          index,
          { gallery: match.gallery, items: links },
          initialPoint,
        );
      } catch {
        if (seq !== openSeq || pageHidden) return;
        // Navigate in the current tab so async failure isn't silently swallowed by popup blockers.
        window.location.assign(match.link.href);
      }
    },
    { signal: controller.signal },
  );
}
