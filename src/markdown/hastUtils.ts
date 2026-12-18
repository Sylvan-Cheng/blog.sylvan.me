import type { Element, ElementContent, Root, RootContent } from "hast";

export function isElement(node: unknown): node is Element {
  return (
    typeof node === "object" &&
    node !== null &&
    "type" in node &&
    node.type === "element"
  );
}

export function hasChildren(
  node: Root | RootContent | ElementContent,
): node is (Root | Element) & { children: RootContent[] } {
  return "children" in node && Array.isArray(node.children);
}

export function getTextContent(
  node: Readonly<Element | Root | RootContent | ElementContent>,
): string {
  if (node.type === "text") return node.value;
  if ("children" in node && Array.isArray(node.children)) {
    return node.children.map((child) => getTextContent(child)).join("");
  }
  return "";
}

export function toClassList(className: unknown): string[] {
  if (Array.isArray(className)) return className.filter(Boolean).map(String);
  if (typeof className === "string") {
    return className.split(/\s+/).filter(Boolean);
  }
  return [];
}
