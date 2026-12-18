export const FLOW_COLS = 47;
export const FLOW_ROWS = 13;
const CX = 23;
const CY = 6;
const COL_SCALE = 0.54;
const ROW_SCALE = 1.05;
const VOID_R = 5.4;
const EFFECTIVE_R2 = (VOID_R * 0.9) ** 2;
const WAVE_LENGTH = 5.2;
const FLOW_SPEED = 2.4;

// Tight localized dipole perturbation around fine pointer (~1-2 checkerboard cells)
const WAKE_RADIUS = 2.65;
const WAKE_RADIUS2 = WAKE_RADIUS * WAKE_RADIUS;
const WAKE_CORE2 = 0.65;
const WAKE_A2 = 1.65;

export interface FlowPointer {
  readonly col: number;
  readonly row: number;
  readonly strength: number;
}

interface FlowCell {
  readonly kind: "space" | "dot" | "flow";
  readonly stroke: string;
  readonly phi: number;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

function velocityToStroke(vx: number, vy: number): string {
  const angle = Math.atan2(vy * 0.78, vx);
  const deg = ((((angle * 180) / Math.PI) % 180) + 180) % 180;
  if (deg >= 13 && deg < 62) return "\\";
  if (deg >= 62 && deg < 118) return "|";
  if (deg >= 118 && deg <= 167) return "/";
  return "-";
}

const GRID_CELLS: readonly FlowCell[] = (() => {
  const cells: FlowCell[] = [];
  for (let r = 0; r < FLOW_ROWS; r++) {
    for (let c = 0; c < FLOW_COLS; c++) {
      const x = c * COL_SCALE;
      const y = r * ROW_SCALE;
      if ((Math.abs(c - CX) + (r % 2)) % 2 !== 0) {
        cells.push({ kind: "space", stroke: " ", phi: 0, x, y, vx: 0, vy: 0 });
        continue;
      }

      const dx = (c - CX) * COL_SCALE;
      const dy = (r - CY) * ROW_SCALE;
      const dist = Math.hypot(dx, dy);
      const env = Math.hypot((c - CX) / 22.5, (r - CY) / 6.3);

      if (env > 0.98 || dist < VOID_R * 0.74) {
        cells.push({ kind: "space", stroke: " ", phi: 0, x, y, vx: 0, vy: 0 });
        continue;
      }

      if (dist < VOID_R * 0.9 || env > 0.84) {
        cells.push({ kind: "dot", stroke: ".", phi: 0, x, y, vx: 0, vy: 0 });
        continue;
      }

      const r2 = dist * dist;
      const r4 = r2 * r2;
      const vx = 1 - (EFFECTIVE_R2 * (dx * dx - dy * dy)) / r4;
      const vy = (-2 * EFFECTIVE_R2 * dx * dy) / r4;
      const stroke = velocityToStroke(vx, vy);
      const phi = dx * (1 + EFFECTIVE_R2 / r2);
      cells.push({ kind: "flow", stroke, phi, x, y, vx, vy });
    }
  }
  return cells;
})();

/**
 * Renders one 47x13 pure 7-bit ASCII potential-flow frame around the central
 * void. Passing `null` renders the symmetric static/reduced-motion frame.
 * Optional `pointer` adds a subtle localized 1-2 cell potential-flow wake.
 */
export function renderNotFoundFlowFrame(
  elapsedSec: number | null,
  pointer?: FlowPointer | null,
): string {
  const hasPointer =
    elapsedSec !== null &&
    pointer !== null &&
    pointer !== undefined &&
    pointer.strength > 0.01;
  const px = hasPointer ? pointer.col * COL_SCALE : 0;
  const py = hasPointer ? pointer.row * ROW_SCALE : 0;
  const strength = hasPointer ? pointer.strength : 0;

  const lines: string[] = [];
  for (let r = 0; r < FLOW_ROWS; r++) {
    let line = "";
    const rowOffset = r * FLOW_COLS;
    for (let c = 0; c < FLOW_COLS; c++) {
      const cell = GRID_CELLS[rowOffset + c];
      if (!cell || cell.kind === "space") {
        line += " ";
      } else if (cell.kind === "dot" || elapsedSec === null) {
        line += cell.stroke;
      } else {
        const rawPhase = (cell.phi - elapsedSec * FLOW_SPEED) % WAVE_LENGTH;
        const phase =
          (rawPhase < 0 ? rawPhase + WAVE_LENGTH : rawPhase) / WAVE_LENGTH;
        if (phase < 0.28) {
          line += ".";
          continue;
        }

        if (hasPointer) {
          const pdx = cell.x - px;
          const pdy = cell.y - py;
          const d2 = pdx * pdx + pdy * pdy;
          if (d2 < WAKE_RADIUS2) {
            const t = 1 - d2 / WAKE_RADIUS2;
            const falloff = strength * t * t;
            const denom = (d2 + WAKE_CORE2) * (d2 + WAKE_CORE2);
            const dvx =
              -((WAKE_A2 * (pdx * pdx - pdy * pdy)) / denom) * falloff;
            const dvy = -((2 * WAKE_A2 * pdx * pdy) / denom) * falloff;
            line += velocityToStroke(cell.vx + dvx, cell.vy + dvy);
            continue;
          }
        }

        line += cell.stroke;
      }
    }
    lines.push(line);
  }
  return lines.join("\n");
}
