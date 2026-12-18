import { decodeHashFragment, isPlainPrimaryClick } from "./dom";

function positionPopover(popover: HTMLElement, trigger: HTMLElement): boolean {
  const gap = 8;
  const pad = 16;
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const triggerRect = trigger.getBoundingClientRect();

  if (triggerRect.bottom < 0 || triggerRect.top > vh) {
    return false;
  }

  // Reset coordinates before measuring so stale left offsets cannot clamp shrink-to-fit width.
  popover.style.left = "0px";
  popover.style.top = "0px";
  const popRect = popover.getBoundingClientRect();
  let left = triggerRect.left + triggerRect.width / 2 - popRect.width / 2;
  left = Math.max(pad, Math.min(left, vw - popRect.width - pad));

  let top = triggerRect.bottom + gap;
  if (top + popRect.height > vh - pad) {
    top = Math.max(pad, triggerRect.top - popRect.height - gap);
  }

  popover.style.left = `${Math.round(left)}px`;
  popover.style.top = `${Math.round(top)}px`;
  return true;
}

function initFootnotePopover(): void {
  if (typeof HTMLElement.prototype.showPopover !== "function") return;

  const article = document.getElementById("article");
  if (!article?.querySelector("section[data-footnotes]")) return;

  const jumpLabel = article.dataset.footnoteJump?.trim() ?? "";
  const footnotesLabel = article.dataset.footnotesLabel?.trim() ?? "";
  const popover = document.createElement("div");
  popover.className = "footnote-popover";
  popover.setAttribute("popover", "auto");
  popover.setAttribute("role", "dialog");
  popover.setAttribute("aria-labelledby", "footnote-popover-label");
  popover.tabIndex = -1;
  popover.dataset.pagefindIgnore = "";
  popover.dataset.printHide = "";

  const head = document.createElement("div");
  head.className = "footnote-popover-head";

  const indexEl = document.createElement("span");
  indexEl.id = "footnote-popover-label";
  indexEl.className = "footnote-popover-index";

  const jumpLink = document.createElement("a");
  jumpLink.className = "footnote-popover-jump";
  jumpLink.href = "#footnote-label";

  head.append(indexEl, jumpLink);

  const body = document.createElement("div");
  body.className = "prose footnote-popover-body";

  popover.append(head, body);
  document.body.append(popover);

  let activeTrigger: HTMLAnchorElement | null = null;
  let dismissedTrigger: HTMLAnchorElement | null = null;
  let dismissedAt = 0;
  let closingForJump = false;
  let openedByKeyboard = false;
  let restoreFocusOnClose = false;
  let repositionFrame = 0;

  const hide = (): void => {
    if (popover.matches(":popover-open")) {
      popover.hidePopover();
    }
  };

  const scheduleReposition = (): void => {
    if (repositionFrame !== 0 || !activeTrigger) return;
    if (!popover.matches(":popover-open")) return;
    repositionFrame = window.requestAnimationFrame(() => {
      repositionFrame = 0;
      if (!activeTrigger || !popover.matches(":popover-open")) return;
      if (!positionPopover(popover, activeTrigger)) {
        hide();
      }
    });
  };

  jumpLink.addEventListener("click", () => {
    closingForJump = true;
    hide();
  });

  const focusableSelector =
    'a[href], button:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

  popover.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      restoreFocusOnClose = true;
      return;
    }

    if (event.key !== "Tab" || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    const focusables = Array.from(
      popover.querySelectorAll<HTMLElement>(focusableSelector),
    ).filter((el) => el.getClientRects().length > 0);
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;

    const shouldClose =
      !first ||
      !last ||
      !(active instanceof Node) ||
      (event.shiftKey
        ? active === popover ||
          active === first ||
          Boolean(
            first.compareDocumentPosition(active) &
              Node.DOCUMENT_POSITION_PRECEDING,
          )
        : active === last ||
          Boolean(
            last.compareDocumentPosition(active) &
              Node.DOCUMENT_POSITION_FOLLOWING,
          ));

    if (shouldClose) {
      event.preventDefault();
      restoreFocusOnClose = true;
      hide();
    }
  });

  popover.addEventListener("focusout", (event) => {
    if (!popover.matches(":popover-open")) return;
    const next = event.relatedTarget;
    if (
      next instanceof Node &&
      !popover.contains(next) &&
      next !== activeTrigger
    ) {
      hide();
    }
  });

  // Capture same-trigger re-clicks before native popover="auto" light-dismisses on pointerup.
  article.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0 || !(event.target instanceof Element)) return;
      const refLink = event.target.closest<HTMLAnchorElement>(
        "a[data-footnote-ref]",
      );
      if (
        refLink &&
        refLink === activeTrigger &&
        popover.matches(":popover-open")
      ) {
        dismissedTrigger = refLink;
        dismissedAt = performance.now();
      } else {
        dismissedTrigger = null;
      }
    },
    true,
  );

  window.addEventListener("pointercancel", () => {
    dismissedTrigger = null;
  });

  article.addEventListener("click", (event) => {
    if (!isPlainPrimaryClick(event) || !(event.target instanceof Element)) {
      return;
    }

    const refLink = event.target.closest<HTMLAnchorElement>(
      "a[data-footnote-ref]",
    );
    if (!refLink) return;

    const targetId = decodeHashFragment(refLink.getAttribute("href"));
    if (!targetId) return;

    const footnoteItem = document.getElementById(targetId);
    if (!footnoteItem) return;

    event.preventDefault();

    if (
      event.detail !== 0 &&
      dismissedTrigger === refLink &&
      performance.now() - dismissedAt < 1000
    ) {
      dismissedTrigger = null;
      hide();
      return;
    }
    dismissedTrigger = null;

    if (activeTrigger === refLink && popover.matches(":popover-open")) {
      restoreFocusOnClose = event.detail === 0;
      hide();
      return;
    }

    const clone = footnoteItem.cloneNode(true);
    if (!(clone instanceof HTMLElement)) return;
    for (const backref of clone.querySelectorAll("[data-footnote-backref]")) {
      backref.remove();
    }
    for (const withId of clone.querySelectorAll("[id]")) {
      withId.removeAttribute("id");
    }

    const numText = refLink.textContent?.trim() ?? "";
    indexEl.replaceChildren();
    if (numText) {
      if (footnotesLabel) {
        const srPrefix = document.createElement("span");
        srPrefix.className = "sr-only";
        srPrefix.textContent = `${footnotesLabel} `;
        indexEl.append(srPrefix);
      }
      indexEl.append(document.createTextNode(`[${numText}]`));
    } else if (footnotesLabel) {
      indexEl.textContent = footnotesLabel;
    }

    jumpLink.href = `#${encodeURIComponent(targetId)}`;
    jumpLink.replaceChildren();
    if (jumpLabel) {
      jumpLink.append(document.createTextNode(`${jumpLabel} `));
    }
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↘";
    jumpLink.append(arrow);

    body.replaceChildren(...Array.from(clone.childNodes));

    activeTrigger = refLink;
    openedByKeyboard = event.detail === 0;
    restoreFocusOnClose = false;
    if (!popover.matches(":popover-open")) {
      popover.showPopover();
    }
    positionPopover(popover, refLink);
    if (openedByKeyboard) {
      popover.focus({ preventScroll: true });
    }
  });

  popover.addEventListener("toggle", (event) => {
    if (event instanceof ToggleEvent && event.newState === "closed") {
      const returnFocusTo = !closingForJump ? activeTrigger : null;
      const shouldRestore =
        restoreFocusOnClose ||
        (openedByKeyboard &&
          document.activeElement !== null &&
          popover.contains(document.activeElement));
      closingForJump = false;
      openedByKeyboard = false;
      restoreFocusOnClose = false;
      activeTrigger = null;
      if (returnFocusTo && shouldRestore) {
        returnFocusTo.focus({ preventScroll: true });
      }
    }
  });

  window.addEventListener("scroll", scheduleReposition, { passive: true });
  window.addEventListener("resize", scheduleReposition, { passive: true });
  window.addEventListener("hashchange", hide);
  window.addEventListener("pagehide", () => {
    if (repositionFrame !== 0) {
      window.cancelAnimationFrame(repositionFrame);
      repositionFrame = 0;
    }
    dismissedTrigger = null;
    closingForJump = false;
    openedByKeyboard = false;
    restoreFocusOnClose = false;
    activeTrigger = null;
    hide();
  });
}

initFootnotePopover();
