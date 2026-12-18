import {
  copyText,
  isPlainPrimaryClick,
  scheduleTransientReset,
  showTransientCopyFeedback,
} from "./dom";

const FEEDBACK_DURATION_MS = 1400;

function initHeadingCopy(): void {
  const article = document.getElementById("article");
  if (!article) return;

  const liveRegion = document.querySelector<HTMLElement>(
    "[data-heading-copy-live]",
  );
  const copiedAnnouncement = article.dataset.sectionCopied ?? "";
  const copyErrorAnnouncement = article.dataset.copyError ?? "";

  const announce = (message: string): void => {
    if (!liveRegion || !message) return;
    liveRegion.textContent = message;
    scheduleTransientReset(
      liveRegion,
      () => {
        liveRegion.textContent = "";
      },
      FEEDBACK_DURATION_MS,
    );
  };

  article.addEventListener("click", async (event) => {
    if (!isPlainPrimaryClick(event) || !(event.target instanceof Element)) {
      return;
    }

    const link = event.target.closest<HTMLAnchorElement>("a.heading-link");
    if (!link) return;

    const href = link.getAttribute("href");
    if (!href?.startsWith("#")) return;

    event.preventDefault();
    const targetUrl = new URL(href, window.location.href).href;
    window.history.replaceState(window.history.state, "", href);

    const ok = await copyText(targetUrl);
    showTransientCopyFeedback(ok ? "copied" : "error", {
      target: link,
      durationMs: FEEDBACK_DURATION_MS,
      apply: (state) => {
        if (state === "copied") {
          delete link.dataset.copyError;
          link.dataset.copied = "true";
        } else if (state === "error") {
          delete link.dataset.copied;
          link.dataset.copyError = "true";
        } else {
          delete link.dataset.copied;
          delete link.dataset.copyError;
        }
      },
    });
    announce(ok ? copiedAnnouncement : copyErrorAnnouncement);
  });
}

initHeadingCopy();
