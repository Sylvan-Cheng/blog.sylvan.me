export interface ParsedCodeMeta {
  collapse: boolean;
  file?: string;
  nolines: boolean;
  wrap: boolean;
}

const CODE_META_TOKEN_RE =
  /([a-zA-Z0-9_-]+)(?:=(?:"([^"]*)"|'([^']*)'|`([^`]*)`|(\S+)))?/g;

export function parseCodeMeta(raw?: string): ParsedCodeMeta {
  const metaMap = new Map<string, string>();

  if (raw) {
    for (const match of raw.matchAll(CODE_META_TOKEN_RE)) {
      const key = match[1];
      if (!key) continue;
      const value = match[2] ?? match[3] ?? match[4] ?? match[5];
      metaMap.set(key, value !== undefined ? value : "true");
    }
  }

  const file = metaMap.get("file");

  return {
    collapse: metaMap.get("collapse") === "true",
    ...(file !== undefined ? { file } : {}),
    nolines: metaMap.get("nolines") === "true",
    wrap: metaMap.get("wrap") === "true",
  };
}
