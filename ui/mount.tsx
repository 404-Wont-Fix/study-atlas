import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import type { ReactNode } from "react";
import parse from "html-react-parser";
const panels = new WeakMap<Element, Root>();
export function paint(node: Element, content: ReactNode) {
  let root = panels.get(node);
  if (!root) {
    root = createRoot(node);
    panels.set(node, root);
  }
  flushSync(() => root.render(content));
}
export function release(node: Element | null) {
  if (!node) return;
  panels.get(node)?.unmount();
  panels.delete(node);
}
// Only trusted, already escaped application templates can cross this adapter.
export function markup(node: Element, html: string) {
  release(node);
  node.replaceChildren();
  paint(node, parse(html));
}
