import { type CopyState, copyText, showTransientCopyFeedback } from "./dom";

function isIgnoredShareError(error: unknown): boolean {
  return (
    (error instanceof DOMException || error instanceof Error) &&
    (error.name === "AbortError" || error.name === "InvalidStateError")
  );
}

const button = document.querySelector<HTMLButtonElement>("[data-share-btn]");

if (button) {
  const { labelShare, labelCopy, labelCopied, labelError } = button.dataset;
  if (labelShare && labelCopy && labelCopied && labelError) {
    const live = document.querySelector<HTMLElement>("[data-share-live]");
    const labelEl =
      button.querySelector<HTMLElement>("[data-share-label]") ?? button;
    const useNativeShare =
      window.matchMedia("(pointer: coarse)").matches &&
      typeof navigator.share === "function";
    const idleLabel = useNativeShare ? labelShare : labelCopy;

    labelEl.textContent = idleLabel;

    const syncCopyState = (state: CopyState): void => {
      if (state === "copied") {
        labelEl.textContent = labelCopied;
        button.dataset.copied = "true";
        delete button.dataset.copyError;
        if (live) live.textContent = labelCopied;
      } else if (state === "error") {
        labelEl.textContent = labelError;
        button.dataset.copyError = "true";
        delete button.dataset.copied;
        if (live) live.textContent = labelError;
      } else {
        labelEl.textContent = idleLabel;
        delete button.dataset.copied;
        delete button.dataset.copyError;
        if (live) live.textContent = "";
      }
    };

    let sharing = false;
    button.addEventListener("click", async () => {
      if (useNativeShare) {
        if (sharing) return;
        sharing = true;
        try {
          await navigator.share({
            title: document.title,
            url: window.location.href,
          });
          return;
        } catch (error: unknown) {
          if (isIgnoredShareError(error)) {
            return;
          }
          // Non-abort native share failures fall back to copying the URL.
        } finally {
          sharing = false;
        }
      }

      const ok = await copyText(window.location.href);
      showTransientCopyFeedback(ok ? "copied" : "error", {
        target: button,
        apply: syncCopyState,
      });
    });
  }
}
