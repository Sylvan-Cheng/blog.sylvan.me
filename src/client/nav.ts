import { LOCALE_STORAGE_KEY } from "@/config";
import { isPlainPrimaryClick, scrollToTopSmooth } from "./dom";

function initLocalePersistenceAndBackToTop(): void {
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const choice = event.target
      .closest<HTMLAnchorElement>("a[data-locale-choice]")
      ?.dataset.localeChoice?.trim();
    if (!choice) return;
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, choice);
    } catch {}
  });

  document.addEventListener("click", (event) => {
    if (!isPlainPrimaryClick(event) || !(event.target instanceof Element)) {
      return;
    }
    const backToTop = event.target.closest<HTMLAnchorElement>("a.footer-top");
    if (!backToTop) return;
    event.preventDefault();
    scrollToTopSmooth();
  });
}

function initLangMenu(): void {
  const picker = document.querySelector<HTMLElement>(".lang-picker");
  const menu = document.getElementById("lang-menu");
  if (!picker || !menu || typeof menu.hidePopover !== "function") return;

  const trigger = picker.querySelector<HTMLElement>(
    '[popovertarget="lang-menu"]',
  );

  const hideMenu = (): void => {
    if (menu.matches(":popover-open")) {
      menu.hidePopover();
    }
  };

  // Only close on focusout when focus moves to a real node outside `.lang-picker`
  // (Safari/macOS fires focusout with relatedTarget === null before link click).
  picker.addEventListener("focusout", (event) => {
    if (!menu.matches(":popover-open")) return;
    const next = event.relatedTarget;
    if (next instanceof Node && !picker.contains(next)) {
      hideMenu();
    }
  });

  document.addEventListener("pointerdown", (event) => {
    if (
      menu.matches(":popover-open") &&
      event.target instanceof Node &&
      !picker.contains(event.target)
    ) {
      hideMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.matches(":popover-open")) {
      event.preventDefault();
      const returnFocus =
        document.activeElement instanceof Node &&
        menu.contains(document.activeElement);
      hideMenu();
      if (returnFocus) {
        trigger?.focus();
      }
    }
  });

  window.addEventListener("scroll", hideMenu, { passive: true });
  window.addEventListener("pagehide", hideMenu);

  const mobileQuery = window.matchMedia("(max-width: 767px)");
  mobileQuery.addEventListener("change", (event) => {
    if (event.matches) {
      hideMenu();
    }
  });

  menu.addEventListener("click", (event) => {
    if (!isPlainPrimaryClick(event) || !(event.target instanceof Element)) {
      return;
    }
    const current = event.target.closest<HTMLAnchorElement>(
      'a[aria-current="page"]',
    );
    if (current) {
      event.preventDefault();
      hideMenu();
    }
  });
}

function initNav(): void {
  initLocalePersistenceAndBackToTop();
  initLangMenu();

  const dialog = document.querySelector<HTMLDialogElement>(
    "dialog[data-mobile-menu]",
  );
  const openTriggers = Array.from(
    document.querySelectorAll<HTMLElement>("[data-menu-open]"),
  );
  if (!dialog || openTriggers.length === 0) return;

  let activeTrigger: HTMLElement | null = null;

  for (const trigger of openTriggers) {
    trigger.addEventListener("click", () => {
      if (dialog.open) return;
      activeTrigger = trigger;
      dialog.showModal();
      trigger.setAttribute("aria-expanded", "true");
    });
  }

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      dialog.close();
      return;
    }

    if (!(event.target instanceof Element)) return;

    if (event.target.closest("[data-menu-close]")) {
      dialog.close();
      return;
    }

    if (
      isPlainPrimaryClick(event) &&
      event.target.closest<HTMLAnchorElement>(
        'a[data-locale-choice][aria-current="page"]',
      )
    ) {
      event.preventDefault();
      dialog.close();
    }
  });

  dialog.addEventListener("close", () => {
    const restoreTarget = activeTrigger ?? openTriggers[0] ?? null;
    restoreTarget?.setAttribute("aria-expanded", "false");
    restoreTarget?.focus();
    activeTrigger = null;
  });

  const desktopQuery = window.matchMedia("(min-width: 768px)");
  desktopQuery.addEventListener("change", (event) => {
    if (event.matches && dialog.open) {
      dialog.close();
    }
  });

  window.addEventListener("pagehide", () => {
    if (dialog.open) {
      dialog.close();
    }
  });
}

initNav();
