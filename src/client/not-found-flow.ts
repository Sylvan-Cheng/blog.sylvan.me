import {
  FLOW_COLS,
  FLOW_ROWS,
  type FlowPointer,
  renderNotFoundFlowFrame,
} from "@/lib/notFoundFlow";

const FRAME_INTERVAL_MS = 125; // Calm 8 fps laminar drift
const POINTER_EASE = 0.45;
const POINTER_DECAY = 0.65;

function initNotFoundFlow(): void {
  const pre = document.querySelector<HTMLPreElement>("[data-not-found-flow]");
  if (!pre) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let rafId = 0;
  let visible = true;
  let lastPaint = 0;
  let startTime = 0;

  let pointerInside = false;
  let pointerClientX = 0;
  let pointerClientY = 0;
  let curCol = 0;
  let curRow = 0;
  let strength = 0;

  const resetPointer = (): void => {
    pointerInside = false;
    strength = 0;
  };

  const stop = (resetStatic: boolean): void => {
    if (rafId !== 0) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (resetStatic) {
      resetPointer();
      pre.textContent = renderNotFoundFlowFrame(null);
    }
  };

  const tick = (now: number): void => {
    rafId = 0;
    if (reducedMotion.matches || document.hidden || !visible) return;

    if (startTime === 0) startTime = now;
    if (now - lastPaint >= FRAME_INTERVAL_MS) {
      lastPaint = now;

      let activePointer: FlowPointer | null = null;
      if (pointerInside) {
        const rect = pre.getBoundingClientRect();
        const nx =
          rect.width > 0 ? (pointerClientX - rect.left) / rect.width : -1;
        const ny =
          rect.height > 0 ? (pointerClientY - rect.top) / rect.height : -1;
        if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
          const targetCol = nx * (FLOW_COLS - 1);
          const targetRow = ny * (FLOW_ROWS - 1);
          if (strength === 0) {
            curCol = targetCol;
            curRow = targetRow;
          } else {
            curCol += (targetCol - curCol) * POINTER_EASE;
            curRow += (targetRow - curRow) * POINTER_EASE;
          }
          strength = Math.min(
            1,
            strength + (1 - strength) * POINTER_EASE + 0.08,
          );
          activePointer = { col: curCol, row: curRow, strength };
        }
      }
      if (activePointer === null && strength > 0.01) {
        strength *= POINTER_DECAY;
        if (strength <= 0.01) {
          strength = 0;
        } else {
          activePointer = { col: curCol, row: curRow, strength };
        }
      }

      pre.textContent = renderNotFoundFlowFrame(
        (now - startTime) / 1000,
        activePointer,
      );
    }
    rafId = window.requestAnimationFrame(tick);
  };

  const sync = (): void => {
    if (reducedMotion.matches) {
      stop(true);
      return;
    }
    if (document.hidden || !visible) {
      stop(false);
      return;
    }
    if (rafId === 0) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const stage = pre.closest<HTMLElement>(".not-found-stage") ?? pre;
  stage.addEventListener(
    "pointermove",
    (event: PointerEvent) => {
      if (reducedMotion.matches || event.pointerType === "touch") return;
      pointerClientX = event.clientX;
      pointerClientY = event.clientY;
      pointerInside = true;
    },
    { passive: true },
  );

  const handlePointerOut = (): void => {
    pointerInside = false;
  };
  stage.addEventListener("pointerleave", handlePointerOut);
  stage.addEventListener("pointercancel", handlePointerOut);

  const observer = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    sync();
  });
  observer.observe(pre);

  document.addEventListener("visibilitychange", sync);
  reducedMotion.addEventListener("change", sync);
  window.addEventListener("pagehide", () => {
    resetPointer();
    stop(false);
  });
  window.addEventListener("pageshow", sync);
  sync();
}

initNotFoundFlow();
