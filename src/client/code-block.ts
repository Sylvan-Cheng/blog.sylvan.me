import { type CopyState, copyText, showTransientCopyFeedback } from "./dom";

interface CollapsibleBlock {
  block: HTMLElement;
  code: HTMLElement;
  foldRail: HTMLElement;
  foldButton: HTMLButtonElement;
  foldLabel: HTMLElement | null;
  foldSep: HTMLElement | null;
  foldMeta: HTMLElement | null;
  totalLines: number;
  userCollapsed: boolean;
}

function parseFiniteNumber(raw: string, fallback: number): number {
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) ? value : fallback;
}

function extractCodeText(code: HTMLElement): string {
  const clone = code.cloneNode(true);
  if (!(clone instanceof HTMLElement)) {
    return code.textContent ?? "";
  }
  for (const lineNum of clone.querySelectorAll(".line-number")) {
    lineNum.remove();
  }
  return clone.textContent ?? "";
}

function formatLanguageLabel(raw: string | undefined): string {
  const lang = raw?.trim().toLowerCase() ?? "";
  if (!lang || lang === "plaintext" || lang === "text" || lang === "txt") {
    return "";
  }
  return lang;
}

function readCollapseLimitPx(code: HTMLElement): number {
  const style = window.getComputedStyle(code);
  const linesVar = Number.parseFloat(
    style.getPropertyValue("--code-collapse-lines"),
  );
  const maxLines = Number.isFinite(linesVar) && linesVar > 0 ? linesVar : 12;
  const lineHeight = parseFiniteNumber(style.lineHeight, 21.84);
  const paddingTop = parseFiniteNumber(style.paddingTop, 8);
  const paddingBottom = parseFiniteNumber(style.paddingBottom, 0);
  return maxLines * lineHeight + paddingTop + paddingBottom;
}

function syncWrapButton(button: HTMLButtonElement, wrapped: boolean): void {
  const text = wrapped
    ? (button.dataset.labelWrapped ?? button.dataset.labelWrap)
    : button.dataset.labelWrap;
  const title = wrapped
    ? button.dataset.labelDisable
    : button.dataset.labelEnable;
  button.dataset.wrapped = String(wrapped);
  if (text) button.textContent = text;
  if (title) {
    button.title = title;
    button.setAttribute("aria-label", title);
  }
}

function bindCopyButton(
  button: HTMLButtonElement,
  liveRegion: HTMLElement | null,
  code: HTMLElement,
): void {
  const syncCopy = (state: CopyState): void => {
    const label =
      state === "copied"
        ? button.dataset.labelCopied
        : state === "error"
          ? button.dataset.labelError
          : button.dataset.labelCopy;
    const accessibleLabel =
      state === "error" ? (button.dataset.labelErrorLive ?? label) : label;
    button.dataset.copyState = state;
    if (label) {
      button.textContent = label;
    }
    if (accessibleLabel) {
      button.setAttribute("aria-label", accessibleLabel);
    }
    if (liveRegion) {
      liveRegion.textContent = state === "idle" ? "" : (accessibleLabel ?? "");
    }
  };

  button.addEventListener("click", async () => {
    const ok = await copyText(extractCodeText(code));
    showTransientCopyFeedback(ok ? "copied" : "error", {
      target: button,
      apply: syncCopy,
    });
  });
}

function syncFoldUI(entry: CollapsibleBlock, collapsed: boolean): void {
  const label = collapsed
    ? entry.foldButton.dataset.labelExpand
    : entry.foldButton.dataset.labelCollapse;
  if (entry.foldLabel && label) {
    entry.foldLabel.textContent = label;
  }
  entry.foldButton.setAttribute("aria-expanded", String(!collapsed));

  const template = entry.foldButton.dataset.labelTotal;
  const showMeta = collapsed && Boolean(template) && entry.totalLines > 0;
  if (entry.foldSep) entry.foldSep.hidden = !showMeta;
  if (entry.foldMeta) {
    entry.foldMeta.hidden = !showMeta;
    if (showMeta && template) {
      entry.foldMeta.textContent = template.replace(
        "{total}",
        String(entry.totalLines),
      );
    }
  }
}

function toggleCollapse(entry: CollapsibleBlock): void {
  const collapsing = !entry.userCollapsed;
  const beforeTop = collapsing
    ? entry.foldButton.getBoundingClientRect().top
    : 0;
  entry.userCollapsed = collapsing;
  if (entry.userCollapsed) {
    entry.code.scrollTop = 0;
  }
  entry.block.dataset.collapse = entry.userCollapsed ? "true" : "false";
  syncFoldUI(entry, entry.userCollapsed);

  // Keep the clicked collapse button anchored in the viewport so long blocks don't jump away.
  if (entry.userCollapsed) {
    const afterTop = entry.foldButton.getBoundingClientRect().top;
    const delta = afterTop - beforeTop;
    if (Math.abs(delta) > 2) {
      window.scrollBy({ top: delta, behavior: "instant" });
    }
  }
}

function measureAndApplyCollapse(entries: CollapsibleBlock[]): void {
  // Batch read phase: avoid interleaved layout reads/writes.
  const metrics = entries.map((entry) => {
    const limitPx = readCollapseLimitPx(entry.code);
    return {
      overflowing: entry.code.scrollHeight > limitPx + 4,
    };
  });

  // Batch write phase
  entries.forEach((entry, index) => {
    const info = metrics[index];
    if (!info?.overflowing) {
      entry.foldRail.hidden = true;
      entry.block.dataset.collapse = "fit";
      syncFoldUI(entry, true);
      return;
    }
    entry.foldRail.hidden = false;
    entry.block.dataset.collapse = entry.userCollapsed ? "true" : "false";
    syncFoldUI(entry, entry.userCollapsed);
  });
}

function attachHeader(
  block: HTMLElement,
  code: HTMLElement,
  headerTemplate: HTMLTemplateElement,
  onWrapToggle: () => void,
): void {
  const filename = block.dataset.filename?.trim() ?? "";
  block.dataset.codeEnhanced = "true";

  const fragment = headerTemplate.content.cloneNode(true);
  if (!(fragment instanceof DocumentFragment)) return;

  const labelEl = fragment.querySelector<HTMLElement>("[data-code-label]");
  if (labelEl) {
    const labelText = filename || formatLanguageLabel(block.dataset.language);
    labelEl.textContent = labelText;
    if (!labelText) labelEl.hidden = true;
  }

  const wrapButton =
    fragment.querySelector<HTMLButtonElement>("[data-code-wrap]");
  const copyButton =
    fragment.querySelector<HTMLButtonElement>("[data-code-copy]");
  const liveRegion = fragment.querySelector<HTMLElement>("[data-code-live]");

  if (wrapButton) {
    syncWrapButton(wrapButton, block.hasAttribute("data-wrap"));
    wrapButton.addEventListener("click", () => {
      const wrapped = !block.hasAttribute("data-wrap");
      if (wrapped) block.setAttribute("data-wrap", "");
      else block.removeAttribute("data-wrap");
      code.scrollLeft = 0;
      syncWrapButton(wrapButton, wrapped);
      onWrapToggle();
    });
  }

  if (copyButton) {
    bindCopyButton(copyButton, liveRegion, code);
  }

  block.prepend(fragment);
}

function attachCollapseControl(
  block: HTMLElement,
  code: HTMLElement,
  template: HTMLTemplateElement,
  totalLines: number,
): CollapsibleBlock | null {
  if (!block.hasAttribute("data-collapse")) return null;

  const fragment = template.content.cloneNode(true);
  if (!(fragment instanceof DocumentFragment)) return null;

  const foldRail = fragment.querySelector<HTMLElement>("[data-code-fold-rail]");
  const foldButton =
    fragment.querySelector<HTMLButtonElement>("[data-code-fold]");
  if (!foldRail || !foldButton) return null;

  foldRail.hidden = true;
  const entry: CollapsibleBlock = {
    block,
    code,
    foldRail,
    foldButton,
    foldLabel: foldButton.querySelector<HTMLElement>("[data-code-fold-label]"),
    foldSep: foldButton.querySelector<HTMLElement>("[data-code-fold-sep]"),
    foldMeta: foldButton.querySelector<HTMLElement>("[data-code-fold-meta]"),
    totalLines,
    userCollapsed: block.dataset.collapse !== "false",
  };

  foldButton.addEventListener("click", () => {
    toggleCollapse(entry);
  });

  block.appendChild(fragment);
  return entry;
}

const headerTemplate = document.querySelector<HTMLTemplateElement>(
  "[data-code-header-template]",
);
const foldTemplate = document.querySelector<HTMLTemplateElement>(
  "[data-code-fold-template]",
);

if (headerTemplate && foldTemplate) {
  const collapsibleEntries: CollapsibleBlock[] = [];
  const pendingRemeasure = new Set<CollapsibleBlock>();
  let measureFrame = 0;

  const scheduleRemeasure = (targetEntries: CollapsibleBlock[]): void => {
    for (const entry of targetEntries) pendingRemeasure.add(entry);
    if (pendingRemeasure.size === 0 || measureFrame !== 0) return;
    measureFrame = window.requestAnimationFrame(() => {
      measureFrame = 0;
      const batch = Array.from(pendingRemeasure);
      pendingRemeasure.clear();
      measureAndApplyCollapse(batch);
    });
  };

  // Pass 1: DOM writes only (zero layout reads in the loop).
  for (const block of document.querySelectorAll<HTMLElement>(
    "pre.astro-code",
  )) {
    const code = block.querySelector<HTMLElement>("code");
    if (!code) continue;

    // Wrap scrollable <code> inside bordered .code-body so horizontal scroll & scrollbar stay inset from the 1px frame.
    const body = document.createElement("div");
    body.className = "code-body";
    code.replaceWith(body);
    body.append(code);

    const parsedCount = Number.parseInt(block.dataset.lineCount ?? "", 10);
    const totalLines = Number.isFinite(parsedCount)
      ? parsedCount
      : code.querySelectorAll(".line").length;

    const collapsible = attachCollapseControl(
      block,
      code,
      foldTemplate,
      totalLines,
    );
    if (collapsible) collapsibleEntries.push(collapsible);

    attachHeader(block, code, headerTemplate, () => {
      if (collapsible) {
        if (block.dataset.collapse === "fit") {
          collapsible.userCollapsed = false;
        }
        scheduleRemeasure([collapsible]);
      }
    });
  }

  // Pass 2: batched measurement in next animation frame, after webfont swap, on <details> open, and on viewport resize.
  if (collapsibleEntries.length > 0) {
    scheduleRemeasure(collapsibleEntries);
    void document.fonts?.ready.then(() => {
      scheduleRemeasure(collapsibleEntries);
    });
    document.addEventListener(
      "toggle",
      (event) => {
        const target = event.target;
        if (target instanceof HTMLDetailsElement && target.open) {
          scheduleRemeasure(
            collapsibleEntries.filter((entry) => target.contains(entry.block)),
          );
        }
      },
      true,
    );
    window.addEventListener(
      "resize",
      () => {
        scheduleRemeasure(collapsibleEntries);
      },
      { passive: true },
    );
  }
}
