import { isEditableElement, isPlainPrimaryClick } from "./dom";

interface PagefindSubResult {
  readonly title: string;
  readonly url: string;
  readonly excerpt: string;
  readonly locations?: readonly number[];
}

interface PagefindResultData {
  readonly url: string;
  readonly excerpt: string;
  readonly meta?: Readonly<Record<string, string>>;
  readonly sub_results?: readonly PagefindSubResult[];
}

interface PagefindSearchResult {
  readonly id: string;
  data(): Promise<PagefindResultData>;
}

interface PagefindSearchResponse {
  readonly results: readonly PagefindSearchResult[];
}

interface PagefindModule {
  init(): Promise<void>;
  search(term: string): Promise<PagefindSearchResponse>;
}

interface SearchElements {
  readonly root: HTMLElement;
  readonly form: HTMLFormElement;
  readonly input: HTMLInputElement;
  readonly clearBtn: HTMLButtonElement;
  readonly summaryEl: HTMLElement;
  readonly liveEl: HTMLElement | null;
  readonly resultsEl: HTMLUListElement;
  readonly discoveryEl: HTMLElement;
}

interface SearchMessages {
  readonly one: string;
  readonly many: string;
  readonly zero: string;
  readonly error: string;
}

const DEBOUNCE_MS = 80;
const MAX_RESULTS = 20;
const MAX_SUB_RESULTS = 2;
const IME_TAIL_MS = 60;
const PAGEFIND_MODULE_URL = "/pagefind/pagefind.js";
const MARK_SPLIT_RE = /(<mark>[\s\S]*?<\/mark>)/gi;
const MARK_INNER_RE = /^<mark>([\s\S]*?)<\/mark>$/i;
const ENTITY_MAP: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
};
const ENTITY_RE = /&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi;
const EXCERPT_TOKEN_RE =
  /<\/?mark>|&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);|[\s\S]/gi;

let pagefindPromise: Promise<PagefindModule> | null = null;

function loadPagefind(): Promise<PagefindModule> {
  if (!pagefindPromise) {
    pagefindPromise = (async () => {
      const mod = (await import(
        /* @vite-ignore */ PAGEFIND_MODULE_URL
      )) as PagefindModule;
      await mod.init();
      return mod;
    })().catch((err) => {
      pagefindPromise = null;
      throw err;
    });
  }
  return pagefindPromise;
}

function decodeEntities(value: string): string {
  return value.replace(ENTITY_RE, (entity) => {
    const lower = entity.toLowerCase();
    const mapped = ENTITY_MAP[lower];
    if (mapped !== undefined) return mapped;
    if (lower.startsWith("&#x")) {
      const code = Number.parseInt(lower.slice(3, -1), 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : entity;
    }
    if (lower.startsWith("&#")) {
      const code = Number.parseInt(lower.slice(2, -1), 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : entity;
    }
    return entity;
  });
}

function isSafeResultUrl(url: string): boolean {
  return (
    (url.startsWith("/") && !url.startsWith("//")) ||
    url.startsWith("https://") ||
    url.startsWith("http://")
  );
}

function formatMessage(template: string, count: number, term: string): string {
  return template
    .replaceAll("{count}", String(count))
    .replaceAll("{term}", () => term);
}

function updateSearchParam(term: string): void {
  const next = new URL(window.location.href);
  const trimmed = term.trim();

  if (trimmed) next.searchParams.set("q", trimmed);
  else next.searchParams.delete("q");

  const nextUrl = `${next.pathname}${next.search}${next.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl !== currentUrl) {
    window.history.replaceState(window.history.state, "", nextUrl);
  }
}

function canGoBackInSite(): boolean {
  if (window.history.length <= 1 || !document.referrer) return false;
  try {
    const ref = new URL(document.referrer);
    return (
      ref.origin === window.location.origin &&
      ref.pathname !== window.location.pathname
    );
  } catch {
    return false;
  }
}

/**
 * Removes Pagefind's repeated heading prefix (e.g. "技术成长. ...") from a
 * sub-result excerpt when the heading itself is already shown right above it,
 * including when `<mark>` tags highlight part or all of the heading text.
 */
function stripRepeatedSubHeading(rawExcerpt: string, subTitle: string): string {
  const trimmed = rawExcerpt.trim();
  const title = subTitle.trim();
  if (!title) return trimmed;

  let plain = "";
  let inMark = false;
  let matchEnd = -1;

  EXCERPT_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null = EXCERPT_TOKEN_RE.exec(trimmed);
  while (match !== null) {
    const token = match[0];
    const lower = token.toLowerCase();
    if (lower === "<mark>") {
      inMark = true;
      match = EXCERPT_TOKEN_RE.exec(trimmed);
      continue;
    }
    if (lower === "</mark>") {
      inMark = false;
      if (matchEnd !== -1) {
        matchEnd = EXCERPT_TOKEN_RE.lastIndex;
        break;
      }
      match = EXCERPT_TOKEN_RE.exec(trimmed);
      continue;
    }
    if (matchEnd !== -1) {
      break;
    }

    const decoded = token.startsWith("&") ? decodeEntities(token) : token;
    plain += decoded;

    if (!title.startsWith(plain)) {
      return trimmed;
    }
    if (plain.length === title.length) {
      matchEnd = EXCERPT_TOKEN_RE.lastIndex;
      if (!inMark) break;
    }
    match = EXCERPT_TOKEN_RE.exec(trimmed);
  }

  if (matchEnd === -1) return trimmed;

  let restIdx = matchEnd;
  let sawSeparator = false;
  EXCERPT_TOKEN_RE.lastIndex = restIdx;
  match = EXCERPT_TOKEN_RE.exec(trimmed);
  while (match !== null) {
    const token = match[0];
    const lower = token.toLowerCase();
    if (lower === "<mark>") {
      inMark = true;
      restIdx = EXCERPT_TOKEN_RE.lastIndex;
      match = EXCERPT_TOKEN_RE.exec(trimmed);
      continue;
    }
    if (lower === "</mark>") {
      inMark = false;
      restIdx = EXCERPT_TOKEN_RE.lastIndex;
      match = EXCERPT_TOKEN_RE.exec(trimmed);
      continue;
    }
    if (/^[\s.。:：]$/.test(token)) {
      sawSeparator = true;
      restIdx = EXCERPT_TOKEN_RE.lastIndex;
      match = EXCERPT_TOKEN_RE.exec(trimmed);
      continue;
    }
    break;
  }

  if (!sawSeparator) return trimmed;
  const remainder = trimmed.slice(restIdx).trim();
  if (!remainder) return trimmed;

  const stripped = inMark ? `<mark>${remainder}` : remainder;
  if (!decodeEntities(stripped.replace(/<\/?mark>/gi, "")).trim()) {
    return trimmed;
  }
  return stripped;
}

/**
 * Parses Pagefind's <mark>-only excerpt into safe DOM nodes (zero innerHTML).
 * Moves any leading/trailing spaces out of <mark> (Pagefind's CJK tokenizer
 * often wraps trailing spaces inside <mark>Astro </mark>) so highlight boxes
 * stay visually tight and spacing sits cleanly outside the highlight.
 */
function appendSafeExcerpt(
  container: HTMLElement,
  rawExcerpt: string,
  subTitle?: string,
): void {
  const base = subTitle
    ? stripRepeatedSubHeading(rawExcerpt, subTitle)
    : rawExcerpt;
  const cleaned = base.trim().replace(/^[\s.,。，、;:：；]+/, "");
  if (!cleaned) return;

  const plainText = decodeEntities(cleaned.replace(/<\/?mark>/gi, "")).trim();
  if (!plainText) return;

  const needsTrailingEllipsis = !/[.!?。！？…]$/.test(plainText);
  container.appendChild(document.createTextNode("… "));

  for (const part of cleaned.split(MARK_SPLIT_RE)) {
    if (!part) continue;
    const markMatch = part.match(MARK_INNER_RE);
    if (markMatch) {
      const inner = decodeEntities(markMatch[1] ?? "");
      const leadSpace = inner.match(/^\s+/)?.[0] ?? "";
      const trailSpace = inner.match(/\s+$/)?.[0] ?? "";
      const core = inner.trim();

      if (leadSpace) {
        container.appendChild(document.createTextNode(leadSpace));
      }
      if (core) {
        const mark = document.createElement("mark");
        mark.textContent = core;
        container.appendChild(mark);
      }
      if (trailSpace) {
        container.appendChild(document.createTextNode(trailSpace));
      }
    } else {
      container.appendChild(document.createTextNode(decodeEntities(part)));
    }
  }

  if (needsTrailingEllipsis) {
    container.appendChild(document.createTextNode(" …"));
  }
}

/**
 * Picks up to MAX_SUB_RESULTS anchored sub-results by match count while
 * preserving their natural document order.
 */
function pickSubResults(item: PagefindResultData): PagefindSubResult[] {
  const anchored = (item.sub_results ?? []).filter(
    (sr) =>
      sr.url !== item.url &&
      sr.url.includes("#") &&
      isSafeResultUrl(sr.url) &&
      sr.title.trim().length > 0,
  );
  if (anchored.length <= MAX_SUB_RESULTS) return anchored;

  const indexed = anchored.map((sr, idx) => ({
    sr,
    idx,
    score: sr.locations?.length ?? 0,
  }));
  indexed.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return indexed
    .slice(0, MAX_SUB_RESULTS)
    .sort((a, b) => a.idx - b.idx)
    .map((entry) => entry.sr);
}

function buildSubResultItem(sub: PagefindSubResult): HTMLLIElement {
  const subItem = document.createElement("li");
  subItem.className = "search-sub-item";
  subItem.dataset.searchOption = "true";

  const subLink = document.createElement("a");
  subLink.className = "search-sub-link";
  subLink.href = sub.url;

  const hash = document.createElement("span");
  hash.className = "search-sub-hash";
  hash.setAttribute("aria-hidden", "true");
  hash.textContent = "#";

  const titleSpan = document.createElement("span");
  titleSpan.textContent = sub.title.trim();

  subLink.append(hash, titleSpan);
  subItem.appendChild(subLink);

  if (sub.excerpt) {
    const subExcerpt = document.createElement("p");
    subExcerpt.className = "search-result-excerpt search-sub-excerpt";
    appendSafeExcerpt(subExcerpt, sub.excerpt, sub.title);
    if (subExcerpt.childNodes.length > 0) {
      subItem.appendChild(subExcerpt);
    }
  }

  return subItem;
}

function buildResultNode(item: PagefindResultData): HTMLLIElement | null {
  if (!isSafeResultUrl(item.url)) return null;

  const subResults = pickSubResults(item);

  const li = document.createElement("li");
  li.className = "search-result-item";

  const card = document.createElement("div");
  card.className = "search-result-card";
  card.dataset.searchOption = "true";

  const head = document.createElement("div");
  head.className = "search-result-head";

  const link = document.createElement("a");
  link.className = "search-result-link";
  link.href = item.url;
  link.textContent = item.meta?.title?.trim() || item.url;
  head.appendChild(link);

  const dateText = item.meta?.date?.trim();
  if (dateText) {
    const time = document.createElement("time");
    time.className = "search-result-date num";
    time.textContent = dateText;
    head.appendChild(time);
  }

  card.appendChild(head);

  // S-A deduplication: omit top-level excerpt when anchored sub-results exist
  if (subResults.length === 0 && item.excerpt) {
    const excerpt = document.createElement("p");
    excerpt.className = "search-result-excerpt";
    appendSafeExcerpt(excerpt, item.excerpt);
    if (excerpt.childNodes.length > 0) {
      card.appendChild(excerpt);
    }
  }

  li.appendChild(card);

  if (subResults.length > 0) {
    const subList = document.createElement("ul");
    subList.className = "search-sub-list";

    for (const sub of subResults) {
      subList.appendChild(buildSubResultItem(sub));
    }

    li.appendChild(subList);
  }

  return li;
}

function querySearchElements(): SearchElements | null {
  const root = document.querySelector<HTMLElement>("[data-pagefind-search]");
  if (!root) return null;

  const form = root.querySelector<HTMLFormElement>("[data-search-form]");
  const input = root.querySelector<HTMLInputElement>("[data-search-input]");
  const clearBtn = root.querySelector<HTMLButtonElement>("[data-search-clear]");
  const summaryEl = root.querySelector<HTMLElement>("[data-search-summary]");
  const liveEl = root.querySelector<HTMLElement>("[data-search-live]");
  const resultsEl = root.querySelector<HTMLUListElement>(
    "[data-search-results]",
  );
  const discoveryEl = root.querySelector<HTMLElement>(
    "[data-search-discovery]",
  );

  if (
    !form ||
    !input ||
    !clearBtn ||
    !summaryEl ||
    !resultsEl ||
    !discoveryEl
  ) {
    return null;
  }

  return {
    root,
    form,
    input,
    clearBtn,
    summaryEl,
    liveEl,
    resultsEl,
    discoveryEl,
  };
}

interface SearchController {
  readonly els: SearchElements;
  getSelectedIndex(): number;
  getOptions(): HTMLElement[];
  syncInputChrome(): void;
  applySelection(nextIndex: number): void;
  clearToDiscovery(): void;
  scheduleSearch(rawTerm: string): void;
  submitImmediate(): void;
  syncFromUrl(isBfcacheRestore?: boolean): void;
}

function createSearchController(
  els: SearchElements,
  messages: SearchMessages,
): SearchController {
  const { input, clearBtn, summaryEl, liveEl, resultsEl, discoveryEl } = els;

  let debounceTimer = 0;
  let searchSeq = 0;
  let selectedIndex = -1;
  let lastRenderedTerm = "";
  let inFlightTerm = "";

  const syncInputChrome = (): void => {
    clearBtn.hidden = input.value.length === 0;
  };

  const getOptions = (): HTMLElement[] =>
    Array.from(resultsEl.querySelectorAll<HTMLElement>("[data-search-option]"));

  const applySelection = (nextIndex: number): void => {
    const options = getOptions();
    for (const opt of options) {
      delete opt.dataset.selected;
    }
    if (options.length === 0 || nextIndex < 0) {
      selectedIndex = -1;
      if (liveEl) liveEl.textContent = "";
      return;
    }
    const clamped =
      ((nextIndex % options.length) + options.length) % options.length;
    selectedIndex = clamped;
    const active = options[clamped];
    if (active) {
      active.dataset.selected = "true";
      active.scrollIntoView({ block: "nearest", behavior: "instant" });
      if (liveEl) {
        liveEl.textContent =
          active
            .querySelector<HTMLAnchorElement>("a[href]")
            ?.textContent?.trim() ?? "";
      }
    }
  };

  const clearToDiscovery = (): void => {
    window.clearTimeout(debounceTimer);
    debounceTimer = 0;
    searchSeq++;
    selectedIndex = -1;
    if (liveEl) liveEl.textContent = "";
    lastRenderedTerm = "";
    inFlightTerm = "";
    resultsEl.replaceChildren();
    resultsEl.hidden = true;
    summaryEl.textContent = "";
    delete summaryEl.dataset.state;
    discoveryEl.hidden = false;
    updateSearchParam("");
    syncInputChrome();
  };

  const runSearch = async (rawTerm: string): Promise<void> => {
    const term = rawTerm.trim();
    if (!term) {
      clearToDiscovery();
      return;
    }

    const seq = ++searchSeq;
    inFlightTerm = term;
    updateSearchParam(term);

    try {
      const pf = await loadPagefind();
      if (seq !== searchSeq) return;

      const response = await pf.search(term);
      if (seq !== searchSeq) return;

      const slice = response.results.slice(0, MAX_RESULTS);
      const settled = await Promise.allSettled(
        slice.map((entry) => entry.data()),
      );
      if (seq !== searchSeq) return;

      const items: PagefindResultData[] = [];
      for (const result of settled) {
        if (result.status === "fulfilled") {
          items.push(result.value);
        }
      }
      if (slice.length > 0 && items.length === 0) {
        throw new Error("All Pagefind result shards failed to load");
      }

      const nodes: HTMLLIElement[] = [];
      for (const item of items) {
        const node = buildResultNode(item);
        if (node) nodes.push(node);
      }

      const failedCount = slice.length - items.length;
      const skippedCount = items.length - nodes.length;
      const total = Math.max(
        nodes.length,
        response.results.length - failedCount - skippedCount,
      );
      const summaryText =
        total === 0
          ? formatMessage(messages.zero, 0, term)
          : formatMessage(
              total === 1 ? messages.one : messages.many,
              total,
              term,
            );

      // Single atomic DOM commit
      selectedIndex = -1;
      if (liveEl) liveEl.textContent = "";
      inFlightTerm = "";
      lastRenderedTerm = term;
      resultsEl.replaceChildren(...nodes);
      resultsEl.hidden = nodes.length === 0;
      delete summaryEl.dataset.state;
      summaryEl.textContent = summaryText;
      discoveryEl.hidden = true;
    } catch {
      if (seq !== searchSeq) return;
      selectedIndex = -1;
      if (liveEl) liveEl.textContent = "";
      inFlightTerm = "";
      lastRenderedTerm = "";
      resultsEl.replaceChildren();
      resultsEl.hidden = true;
      summaryEl.dataset.state = "error";
      summaryEl.textContent = messages.error;
      discoveryEl.hidden = true;
    }
  };

  const scheduleSearch = (rawTerm: string): void => {
    window.clearTimeout(debounceTimer);
    if (!rawTerm.trim()) {
      clearToDiscovery();
      return;
    }
    debounceTimer = window.setTimeout(() => {
      debounceTimer = 0;
      void runSearch(rawTerm);
    }, DEBOUNCE_MS);
  };

  const submitImmediate = (): void => {
    const term = input.value.trim();
    if (term && term !== lastRenderedTerm && term !== inFlightTerm) {
      window.clearTimeout(debounceTimer);
      debounceTimer = 0;
      void runSearch(term);
    }
  };

  const syncFromUrl = (isBfcacheRestore = false): void => {
    window.clearTimeout(debounceTimer);
    debounceTimer = 0;
    const initialQuery =
      new URLSearchParams(window.location.search).get("q")?.trim() ?? "";
    if (initialQuery) {
      input.value = initialQuery;
      discoveryEl.hidden = true;
      syncInputChrome();
      if (
        isBfcacheRestore &&
        initialQuery === lastRenderedTerm &&
        resultsEl.childElementCount > 0
      ) {
        resultsEl.hidden = false;
        return;
      }
      void runSearch(initialQuery);
    } else {
      input.value = "";
      if (
        document.activeElement === document.body &&
        window.matchMedia("(pointer: fine)").matches
      ) {
        input.focus();
      }
      clearToDiscovery();
      // Silently warm up Pagefind WASM/index in background for instant first keystroke
      void loadPagefind().catch(() => {});
    }
  };

  return {
    els,
    getSelectedIndex: () => selectedIndex,
    getOptions,
    syncInputChrome,
    applySelection,
    clearToDiscovery,
    scheduleSearch,
    submitImmediate,
    syncFromUrl,
  };
}

function bindSearchInputEvents(controller: SearchController): void {
  const { form, input, clearBtn } = controller.els;
  let composing = false;
  let compositionEndedAt = 0;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
  });

  input.addEventListener("compositionstart", () => {
    composing = true;
  });

  input.addEventListener("compositionend", () => {
    composing = false;
    compositionEndedAt = performance.now();
    controller.syncInputChrome();
    if (controller.getSelectedIndex() >= 0) controller.applySelection(-1);
    controller.scheduleSearch(input.value);
  });

  input.addEventListener("input", () => {
    controller.syncInputChrome();
    if (composing) return;
    if (controller.getSelectedIndex() >= 0) controller.applySelection(-1);
    controller.scheduleSearch(input.value);
  });

  input.addEventListener("focus", controller.syncInputChrome);
  input.addEventListener("blur", () => {
    composing = false;
    controller.syncInputChrome();
    if (controller.getSelectedIndex() >= 0) controller.applySelection(-1);
  });

  clearBtn.addEventListener("click", () => {
    composing = false;
    input.value = "";
    controller.clearToDiscovery();
    input.focus();
  });

  input.addEventListener("keydown", (event) => {
    const inIme =
      event.isComposing ||
      composing ||
      performance.now() - compositionEndedAt < IME_TAIL_MS;
    if (inIme) return;

    if (event.key === "ArrowDown") {
      const options = controller.getOptions();
      if (options.length === 0) return;
      event.preventDefault();
      controller.applySelection(controller.getSelectedIndex() + 1);
      return;
    }

    if (event.key === "ArrowUp") {
      const options = controller.getOptions();
      if (options.length === 0) return;
      event.preventDefault();
      const current = controller.getSelectedIndex();
      controller.applySelection(
        current <= 0 ? options.length - 1 : current - 1,
      );
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      const selected = controller.getSelectedIndex();
      if (selected >= 0) {
        const activeLink = controller
          .getOptions()
          [selected]?.querySelector<HTMLAnchorElement>("a[href]");
        if (activeLink?.href) {
          window.location.assign(activeLink.href);
        }
        return;
      }
      controller.submitImmediate();
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      if (input.value.length > 0) {
        input.value = "";
        controller.clearToDiscovery();
      } else if (canGoBackInSite()) {
        window.history.back();
      } else {
        input.blur();
      }
    }
  });
}

function bindSearchResultEvents(controller: SearchController): void {
  const { resultsEl } = controller.els;

  resultsEl.addEventListener("focusin", () => {
    if (controller.getSelectedIndex() >= 0) controller.applySelection(-1);
  });

  let lastPointerX = -1;
  let lastPointerY = -1;
  resultsEl.addEventListener("pointermove", (event) => {
    if (event.clientX === lastPointerX && event.clientY === lastPointerY) {
      return;
    }
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    if (
      controller.getSelectedIndex() < 0 ||
      !(event.target instanceof Element)
    ) {
      return;
    }
    const option = event.target.closest<HTMLElement>("[data-search-option]");
    if (option && option.dataset.selected !== "true") {
      controller.applySelection(-1);
    }
  });

  resultsEl.addEventListener("click", (event) => {
    if (!isPlainPrimaryClick(event) || !(event.target instanceof Element)) {
      return;
    }
    if (event.target.closest("a[href]")) return;
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed && selection.toString().trim()) {
      return;
    }
    const option = event.target.closest<HTMLElement>("[data-search-option]");
    const primaryLink = option?.querySelector<HTMLAnchorElement>("a[href]");
    if (primaryLink?.href) {
      window.location.assign(primaryLink.href);
    }
  });
}

function bindSearchPageEvents(controller: SearchController): void {
  const { input } = controller.els;

  // Re-clicking header search link while on /search/ focuses & selects input instead of reloading
  document.addEventListener("click", (event) => {
    if (!isPlainPrimaryClick(event) || !(event.target instanceof Element)) {
      return;
    }
    const link = event.target.closest<HTMLAnchorElement>("a[data-search-link]");
    if (!link) return;
    try {
      const target = new URL(link.href, window.location.href);
      if (target.pathname === window.location.pathname) {
        event.preventDefault();
        input.focus();
        input.select();
      }
    } catch {}
  });

  // Page-level `Escape` on /search/ resets query when focus is outside input
  document.addEventListener("keydown", (event) => {
    if (
      event.key !== "Escape" ||
      event.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.defaultPrevented ||
      document.activeElement === input ||
      document.querySelector("dialog[open]") ||
      (typeof HTMLElement.prototype.showPopover === "function" &&
        document.querySelector(":popover-open")) ||
      isEditableElement(event.target)
    ) {
      return;
    }

    if (input.value.length > 0 || controller.getSelectedIndex() >= 0) {
      event.preventDefault();
      input.value = "";
      controller.clearToDiscovery();
      input.focus();
    }
  });

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      controller.syncFromUrl(true);
    }
  });
}

function initSearch(): void {
  const els = querySearchElements();
  if (!els) return;

  const messages: SearchMessages = {
    one: els.root.dataset.msgOne ?? "",
    many: els.root.dataset.msgMany ?? "",
    zero: els.root.dataset.msgZero ?? "",
    error: els.root.dataset.msgError ?? "",
  };

  const controller = createSearchController(els, messages);
  bindSearchInputEvents(controller);
  bindSearchResultEvents(controller);
  bindSearchPageEvents(controller);
  controller.syncFromUrl();
}

initSearch();
