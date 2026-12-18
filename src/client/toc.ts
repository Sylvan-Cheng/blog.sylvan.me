import {
  decodeHashFragment,
  isPlainPrimaryClick,
  scrollToTopSmooth,
} from "./dom";

function getHeadingIdFromLink(link: HTMLAnchorElement): string | null {
  return decodeHashFragment(link.getAttribute("href"));
}

/**
 * Single source of truth for the reading activation line: matches CSS
 * `html { scroll-padding-top: var(--anchor-offset) }` (already resolved to px).
 */
function readAnchorOffsetPx(): number {
  const parsed = Number.parseFloat(
    window.getComputedStyle(document.documentElement).scrollPaddingTop,
  );
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Scroll only the internal TOC list container (never `scrollIntoView`, which
 * can hijack main-page scrolling while the reader is actively scrolling).
 */
function keepLinkVisibleInList(
  list: HTMLElement | null,
  link: HTMLAnchorElement,
): void {
  if (!list || list.scrollHeight <= list.clientHeight) return;

  const listRect = list.getBoundingClientRect();
  const linkRect = link.getBoundingClientRect();
  const cushion = linkRect.height * 2;

  if (
    linkRect.top >= listRect.top + cushion &&
    linkRect.bottom <= listRect.bottom - cushion
  ) {
    return;
  }

  const linkOffsetTop = linkRect.top - listRect.top + list.scrollTop;
  const targetTop = Math.max(
    0,
    linkOffsetTop - list.clientHeight / 2 + linkRect.height / 2,
  );
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  list.scrollTo({
    top: targetTop,
    behavior: reducedMotion ? "auto" : "smooth",
  });
}

const article = document.getElementById("article");
const tocNav = document.querySelector<HTMLElement>("[data-toc-nav]");
const tocList = document.querySelector<HTMLElement>("[data-toc-list]");
const tocVernier = document.querySelector<HTMLElement>("[data-toc-vernier]");
const tocTop = document.querySelector<HTMLElement>("[data-toc-top]");
const tocTooltip = document.querySelector<HTMLElement>("[data-toc-tooltip]");
const tocLinks = Array.from(
  document.querySelectorAll<HTMLAnchorElement>("[data-toc-link]"),
);

if (article && tocNav && tocLinks.length > 0) {
  const linkById = new Map<string, HTMLAnchorElement>();
  for (const link of tocLinks) {
    const id = getHeadingIdFromLink(link);
    if (id && !linkById.has(id)) {
      linkById.set(id, link);
    }
  }

  const headings = Array.from(
    article.querySelectorAll<HTMLElement>("h2[id], h3[id]"),
  ).filter((heading) => linkById.has(heading.id));

  if (headings.length > 0) {
    // Allow small tolerance below scroll-padding-top so hash jumps settle cleanly.
    const READLINE_SLACK_PX = 16;
    const BACK_TO_TOP_THRESHOLD_PX = 240;
    const SCROLL_IDLE_SETTLE_MS = 180;
    const CLICK_LOCK_MAX_MS = 2500;
    const SETTLED_DRIFT_PX = 12;
    const SCROLL_KEYS = new Set([
      "ArrowUp",
      "ArrowDown",
      "PageUp",
      "PageDown",
      "Home",
      "End",
      " ",
    ]);
    let activationOffset = readAnchorOffsetPx() + READLINE_SLACK_PX;
    let activeId: string | null = null;
    let lockedId: string | null = null;
    let settledLock: { readonly id: string; readonly scrollY: number } | null =
      null;
    let lockIdleTimer = 0;
    let lockMaxTimer = 0;
    let frameId = 0;
    let resizeFrameId = 0;

    const headingById = new Map<string, HTMLElement>();
    for (const heading of headings) {
      headingById.set(heading.id, heading);
    }

    const clearLockTimers = (): void => {
      if (lockIdleTimer !== 0) {
        window.clearTimeout(lockIdleTimer);
        lockIdleTimer = 0;
      }
      if (lockMaxTimer !== 0) {
        window.clearTimeout(lockMaxTimer);
        lockMaxTimer = 0;
      }
    };

    const clearLock = (): void => {
      lockedId = null;
      settledLock = null;
      clearLockTimers();
    };

    const isAtBottom = (): boolean =>
      window.scrollY > 0 &&
      window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - READLINE_SLACK_PX;

    const settleLock = (): void => {
      if (!lockedId) return;
      const settledId = lockedId;
      lockedId = null;
      clearLockTimers();

      const target = headingById.get(settledId);
      const rect = target?.getBoundingClientRect();
      // Preserve the clicked heading while resting at its settled scroll position
      // (tolerates bottom-of-page targets & minor lazy-layout shifts), but unlock
      // immediately as soon as the viewport scrolls away (including native scrollbar drags).
      if (
        rect &&
        ((isAtBottom() && rect.top >= 0 && rect.top <= window.innerHeight) ||
          (rect.top >= -READLINE_SLACK_PX && rect.top <= activationOffset + 96))
      ) {
        settledLock = { id: settledId, scrollY: window.scrollY };
        return;
      }
      settledLock = null;
      scheduleSync();
    };

    const rearmIdleSettle = (): void => {
      if (!lockedId) return;
      if (lockIdleTimer !== 0) window.clearTimeout(lockIdleTimer);
      lockIdleTimer = window.setTimeout(settleLock, SCROLL_IDLE_SETTLE_MS);
    };

    const lockActive = (id: string): void => {
      clearLock();
      lockedId = id;
      setActive(id);
      lockIdleTimer = window.setTimeout(settleLock, 350);
      lockMaxTimer = window.setTimeout(settleLock, CLICK_LOCK_MAX_MS);
    };

    const syncVernier = (link: HTMLAnchorElement | null): void => {
      if (!tocVernier) return;
      if (!link) {
        tocVernier.dataset.active = "false";
        return;
      }
      tocVernier.style.transform = `translateY(${link.offsetTop}px)`;
      tocVernier.style.height = `${link.offsetHeight}px`;
      tocVernier.dataset.active = "true";
    };

    const setActive = (nextId: string | null): void => {
      if (nextId === activeId) return;
      activeId = nextId;
      let activeLink: HTMLAnchorElement | null = null;
      for (const [id, link] of linkById) {
        if (id === activeId) {
          link.setAttribute("aria-current", "true");
          keepLinkVisibleInList(tocList, link);
          activeLink = link;
        } else {
          link.removeAttribute("aria-current");
        }
      }
      syncVernier(activeLink);
    };

    const resolveActiveId = (): string | null => {
      if (lockedId) {
        return lockedId;
      }

      if (settledLock) {
        if (
          Math.abs(window.scrollY - settledLock.scrollY) <= SETTLED_DRIFT_PX
        ) {
          return settledLock.id;
        }
        settledLock = null;
      }

      if (isAtBottom()) {
        return headings[headings.length - 1]?.id ?? null;
      }

      for (let i = headings.length - 1; i >= 0; i -= 1) {
        const heading = headings[i];
        if (
          heading &&
          heading.getBoundingClientRect().top <= activationOffset
        ) {
          return heading.id;
        }
      }

      // Keep the TOC calm at the very top of the page before the reader scrolls.
      if (window.scrollY < 24) {
        return null;
      }

      return headings[0]?.id ?? null;
    };

    const isTocVisible = (): boolean =>
      typeof tocNav.checkVisibility === "function"
        ? tocNav.checkVisibility()
        : tocNav.offsetParent !== null;

    const syncBackToTop = (): void => {
      if (!tocTop) return;
      const visible = window.scrollY > BACK_TO_TOP_THRESHOLD_PX;
      if (!visible && document.activeElement === tocTop) {
        tocTop.blur();
      }
      tocTop.dataset.visible = String(visible);
      tocTop.tabIndex = visible ? 0 : -1;
      tocTop.setAttribute("aria-hidden", String(!visible));
    };

    const syncTruncatedTitles = (): void => {
      if (!isTocVisible()) return;
      // Batch DOM reads before dataset writes to avoid interleaved layout thrashing.
      const states = tocLinks.map((link) => ({
        link,
        truncated: link.scrollWidth > link.clientWidth + 1,
        text: link.textContent?.trim() ?? "",
      }));
      for (const { link, truncated, text } of states) {
        if (truncated && text) {
          link.dataset.fullTitle = text;
        } else {
          delete link.dataset.fullTitle;
        }
      }
    };

    const hideTooltip = (): void => {
      if (tocTooltip) tocTooltip.hidden = true;
    };

    const showTooltip = (link: HTMLAnchorElement): void => {
      if (!tocTooltip) return;
      const text = link.dataset.fullTitle;
      if (!text) {
        tocTooltip.hidden = true;
        return;
      }
      tocTooltip.textContent = text;
      tocTooltip.style.left = "0px";
      tocTooltip.style.top = "0px";
      tocTooltip.hidden = false;
      const linkRect = link.getBoundingClientRect();
      const tipRect = tocTooltip.getBoundingClientRect();
      const pad = 12;
      const left = Math.max(
        pad,
        Math.min(
          linkRect.left,
          document.documentElement.clientWidth - tipRect.width - pad,
        ),
      );
      const rawTop = linkRect.top - tipRect.height - 6;
      const top =
        rawTop < pad
          ? Math.min(
              window.innerHeight - tipRect.height - pad,
              linkRect.bottom + 6,
            )
          : rawTop;
      tocTooltip.style.left = `${Math.round(left)}px`;
      tocTooltip.style.top = `${Math.round(top)}px`;
    };

    if (tocList && tocTooltip) {
      tocList.addEventListener("pointerover", (event) => {
        if (
          event.pointerType === "touch" ||
          !(event.target instanceof Element)
        ) {
          return;
        }
        const link = event.target.closest<HTMLAnchorElement>("[data-toc-link]");
        if (link?.dataset.fullTitle) showTooltip(link);
        else hideTooltip();
      });
      tocList.addEventListener("pointerout", (event) => {
        if (
          event.relatedTarget instanceof Node &&
          tocList.contains(event.relatedTarget)
        ) {
          return;
        }
        hideTooltip();
      });
      tocList.addEventListener("focusin", (event) => {
        if (
          event.target instanceof HTMLAnchorElement &&
          event.target.dataset.fullTitle
        ) {
          showTooltip(event.target);
        }
      });
      tocList.addEventListener("focusout", hideTooltip);
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !tocTooltip.hidden) {
          hideTooltip();
        }
      });
    }

    const syncOverflowEdges = (): void => {
      if (!tocList || !isTocVisible()) return;
      const canScroll = tocList.scrollHeight > tocList.clientHeight + 1;
      const hasTop = canScroll && tocList.scrollTop > 2;
      const hasBottom =
        canScroll &&
        tocList.scrollTop + tocList.clientHeight < tocList.scrollHeight - 2;
      tocList.dataset.scrollTop = String(hasTop);
      tocList.dataset.scrollBottom = String(hasBottom);
    };

    const scheduleSync = (): void => {
      rearmIdleSettle();
      if (frameId !== 0 || !isTocVisible()) return;
      frameId = window.requestAnimationFrame(() => {
        frameId = 0;
        hideTooltip();
        syncBackToTop();
        setActive(resolveActiveId());
        syncOverflowEdges();
      });
    };

    window.addEventListener("scroll", scheduleSync, { passive: true });
    window.addEventListener("scrollend", settleLock, { passive: true });
    window.addEventListener("wheel", clearLock, { passive: true });
    window.addEventListener(
      "touchstart",
      (event) => {
        if (event.target instanceof Node && !tocNav.contains(event.target)) {
          clearLock();
        }
      },
      { passive: true },
    );
    window.addEventListener(
      "pointerdown",
      (event) => {
        if (event.target instanceof Node && !tocNav.contains(event.target)) {
          clearLock();
        }
      },
      { passive: true },
    );
    window.addEventListener("keydown", (event) => {
      if (SCROLL_KEYS.has(event.key)) {
        clearLock();
      }
    });

    tocList?.addEventListener("click", (event) => {
      if (!isPlainPrimaryClick(event) || !(event.target instanceof Element)) {
        return;
      }
      const link = event.target.closest<HTMLAnchorElement>("[data-toc-link]");
      if (!link) return;
      const id = getHeadingIdFromLink(link);
      if (id && linkById.has(id)) {
        lockActive(id);
      }
    });

    tocTop?.addEventListener("click", (event) => {
      if (!isPlainPrimaryClick(event)) return;
      event.preventDefault();
      clearLock();
      scrollToTopSmooth();
    });

    tocList?.addEventListener(
      "scroll",
      () => {
        hideTooltip();
        syncOverflowEdges();
      },
      { passive: true },
    );

    window.addEventListener(
      "resize",
      () => {
        if (resizeFrameId !== 0) return;
        resizeFrameId = window.requestAnimationFrame(() => {
          resizeFrameId = 0;
          activationOffset = readAnchorOffsetPx() + READLINE_SLACK_PX;
          hideTooltip();
          syncTruncatedTitles();
          syncOverflowEdges();
          syncBackToTop();
          syncVernier(activeId ? (linkById.get(activeId) ?? null) : null);
          scheduleSync();
        });
      },
      { passive: true },
    );

    const syncFromHash = (): boolean => {
      const id = decodeHashFragment(window.location.hash);
      if (!id || !linkById.has(id)) return false;
      lockActive(id);
      return true;
    };

    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("pagehide", () => {
      if (frameId !== 0) {
        window.cancelAnimationFrame(frameId);
        frameId = 0;
      }
      if (resizeFrameId !== 0) {
        window.cancelAnimationFrame(resizeFrameId);
        resizeFrameId = 0;
      }
      clearLock();
      hideTooltip();
    });

    syncTruncatedTitles();
    syncOverflowEdges();
    syncBackToTop();
    if (!syncFromHash() && isTocVisible()) {
      setActive(resolveActiveId());
    }

    document.fonts?.ready.then(() => {
      syncTruncatedTitles();
      syncOverflowEdges();
      if (isTocVisible()) {
        setActive(resolveActiveId());
      }
      syncVernier(activeId ? (linkById.get(activeId) ?? null) : null);
    });
  }
}
