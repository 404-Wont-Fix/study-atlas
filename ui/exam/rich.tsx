import { useLayoutEffect, useRef } from "react";

type RichBridge = (el: HTMLElement, source: string) => Promise<void> | void;

function bridge(): RichBridge | undefined {
  return (window as Window & { atlasRich?: RichBridge }).atlasRich;
}

/**
 * Shows the raw source immediately (React children) and upgrades it to rich
 * HTML through the shared markdown pipeline. React only rewrites the text when
 * `value` changes, so the upgraded DOM survives unrelated re-renders.
 */
export function Rich({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const render = bridge();
    if (render) void render(el, value);
  }, [value]);
  return (
    <div ref={ref} className={className ? "rich " + className : "rich"}>
      {value}
    </div>
  );
}
