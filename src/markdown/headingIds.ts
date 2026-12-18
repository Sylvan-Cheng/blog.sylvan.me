import { slugifyStr } from "../lib/content/slugify.ts";

export function buildHeadingId(text: string, usedIds: Set<string>): string {
  const baseId = slugifyStr(text);
  let id = baseId;

  if (usedIds.has(id)) {
    let suffix = 2;
    while (usedIds.has(`${baseId}-${suffix}`)) suffix++;
    id = `${baseId}-${suffix}`;
  }

  usedIds.add(id);
  return id;
}
