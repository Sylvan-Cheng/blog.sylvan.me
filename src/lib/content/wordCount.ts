const CJK_CHAR_RE = /[\u3400-\u4dbf\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/g;
const CJK_PUNCTUATION_RE =
  /[\u3000-\u303f\uff01-\uff0f\uff1a-\uff20\uff3b-\uff40\uff5b-\uff65\uffe0-\uffef]/g;
const HAS_WORD_CHAR_RE = /[\p{L}\p{N}]/u;

function stripMarkdown(text: string): string {
  return text
    .replace(/^(`{3,}|~{3,})[\s\S]*?^\1[ \t]*$/gm, "")
    .replace(/`[^`]+`/g, "")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/<\/?[a-z][^>]*>/gi, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>]/g, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .trim();
}

export function countWords(text: string): number {
  const stripped = stripMarkdown(text);
  const cjk = (stripped.match(CJK_CHAR_RE) ?? []).length;
  const noCjk = stripped
    .replace(CJK_CHAR_RE, " ")
    .replace(CJK_PUNCTUATION_RE, " ");
  const latin = noCjk
    .trim()
    .split(/\s+/)
    .filter((token) => HAS_WORD_CHAR_RE.test(token)).length;
  return cjk + latin;
}

export function estimateReadingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 300));
}
