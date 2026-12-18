import { randomBytes } from "node:crypto";

export const MERMAID_TRUST_ATTRIBUTE = "data-sylvan-mermaid-token";
export const MERMAID_TRUST_TOKEN = `mermaid-${randomBytes(16).toString("hex")}`;

export function wrapMermaidSvg(svg: string): string {
  return `<figure class="mermaid-diagram" ${MERMAID_TRUST_ATTRIBUTE}="${MERMAID_TRUST_TOKEN}">${svg}</figure>`;
}
