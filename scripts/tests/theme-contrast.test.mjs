import assert from "node:assert/strict";
import test from "node:test";
import { SCHEMES } from "../../src/theme/registry.ts";

const HEX_COLOR_RE = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;

function srgbChannel(hexPair) {
  const c = Number.parseInt(hexPair, 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex) {
  if (typeof hex !== "string" || !HEX_COLOR_RE.test(hex)) {
    return Number.NaN;
  }
  const clean = hex.slice(1);
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean;
  const r = srgbChannel(full.slice(0, 2));
  const g = srgbChannel(full.slice(2, 4));
  const b = srgbChannel(full.slice(4, 6));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a, b) {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

test("all theme schemes satisfy contrast thresholds and distinct semantics (light + dark)", () => {
  const errors = [];

  for (const [key, scheme] of Object.entries(SCHEMES)) {
    for (const mode of ["light", "dark"]) {
      const p = scheme[mode].palette;

      if (p.warning.toLowerCase() === p.danger.toLowerCase()) {
        errors.push(
          `${key} (${mode}) warning (${p.warning}) must be distinct from danger (${p.danger})`,
        );
      }

      const checks = [
        // Primary text & interactive tokens on background
        ["foreground on background", p.foreground, p.background, 4.5],
        [
          "text-secondary on background",
          p["text-secondary"],
          p.background,
          4.5,
        ],
        ["text-muted on background", p["text-muted"], p.background, 3.0],
        ["accent on background", p.accent, p.background, 4.5],
        ["accent-contrast on accent", p["accent-contrast"], p.accent, 4.5],
        ["link on background", p.link, p.background, 4.5],
        // Primary text & interactive tokens on surface
        ["foreground on surface", p.foreground, p.surface, 4.5],
        ["text-secondary on surface", p["text-secondary"], p.surface, 4.5],
        ["text-muted on surface", p["text-muted"], p.surface, 3.0],
        ["accent on surface", p.accent, p.surface, 4.5],
        ["link on surface", p.link, p.surface, 4.5],
        // Semantic callout/code tokens on background & surface
        ["info on background", p.info, p.background, 3.5],
        ["success on background", p.success, p.background, 3.5],
        ["warning on background", p.warning, p.background, 3.5],
        ["danger on background", p.danger, p.background, 3.5],
        ["important on background", p.important, p.background, 3.5],
        ["info on surface", p.info, p.surface, 3.0],
        ["success on surface", p.success, p.surface, 3.0],
        ["warning on surface", p.warning, p.surface, 3.0],
        ["danger on surface", p.danger, p.surface, 3.0],
        ["important on surface", p.important, p.surface, 3.0],
      ];

      for (const [name, fg, bg, min] of checks) {
        const ratio = contrastRatio(fg, bg);
        if (!Number.isFinite(ratio)) {
          errors.push(
            `${key} (${mode}) ${name} (${fg} on ${bg}) produced invalid contrast ratio`,
          );
        } else if (ratio < min) {
          errors.push(
            `${key} (${mode}) ${name} (${fg} on ${bg}) contrast ${ratio.toFixed(2)}:1 < ${min}:1`,
          );
        }
      }
    }
  }

  assert.deepEqual(
    errors,
    [],
    `Theme contrast violations:\n${errors.join("\n")}`,
  );
});
