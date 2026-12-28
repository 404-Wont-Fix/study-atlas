// Coordinate in CSS pixels so endpoints follow wrapped words and mobile layouts.
const NS = "http://www.w3.org/2000/svg";
function svgNode(tag: string, attributes: Record<string, string | number>) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes))
    el.setAttribute(key, String(value));
  return el;
}
export function constellation(
  board: HTMLElement,
  used: [number, number][],
  won: boolean,
) {
  const scope = board.closest<HTMLElement>(".inGame")!;
  const svg =
    board.querySelector("svg") ?? svgNode("svg", { "aria-hidden": "true" });
  const rect = board.getBoundingClientRect();
  function port(side: string, i: number) {
    const b = board
      .querySelector('[data-lab="' + side + ":" + i + '"]')!
      .getBoundingClientRect();
    return [
      side === "left" ? b.right - rect.left : b.left - rect.left,
      b.top + b.height / 2 - rect.top,
    ];
  }
  const colors = ["#ffe29d", "#9df4d2", "#ffb7b4", "#9ad9ff", "#d5baff"];
  const painting = document.createDocumentFragment();
  used.forEach(([l, r], index) => {
    const [x, y] = port("left", l),
      [a, b] = port("tile", r),
      dx = (a - x) * 0.46;
    const d = `M${x},${y} C${x + dx},${y} ${a - dx},${b} ${a},${b}`;
    const color = colors[l % colors.length];
    const path = svgNode("path", {
      d,
      stroke: color,
      "stroke-width": won ? 3 : 2,
      fill: "none",
      pathLength: 1,
    });
    if (index === used.length - 1 && !board.dataset.drawn)
      path.classList.add("draw10");
    painting.append(path);
    for (const [cx, cy] of [
      [x, y],
      [a, b],
    ]) {
      painting.append(
        svgNode("circle", { cx, cy, r: 7, fill: color, opacity: ".3" }),
        svgNode("circle", { cx, cy, r: 3, fill: color }),
      );
    }
    if (
      !scope.closest(".still7") &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const spark = svgNode("circle", { r: 3, fill: "#fff" });
      spark.append(
        svgNode("animateMotion", {
          path: d,
          dur: 1.4 + index * 0.22 + "s",
          repeatCount: "indefinite",
        }),
      );
      painting.append(spark);
    }
  });
  svg.replaceChildren(painting);
  board.append(svg);
  board.dataset.drawn = "1";
  scope.classList.toggle("mapped10", won);
  const title = scope.querySelector(".stageTag");
  if (title)
    title.textContent =
      (won ? "星图已点亮" : "已连结") +
      "　" +
      used.length +
      " / " +
      board.querySelectorAll('[data-lab^="left:"]').length;
}
export function carriage(machine: HTMLElement, c: string, count: number) {
  const sheet = machine.querySelector<HTMLElement>(".twSheet");
  if (!sheet) return;
  const meter = machine.querySelector<HTMLElement>(".feed10");
  if (meter)
    meter.style.setProperty("--position", Math.min(97, 3 + count * 5) + "%");
  if (c === "back" || c === "enter" || c.length !== 1) return;
  const impact = document.createElement("span");
  impact.textContent = c;
  impact.className = "impact10";
  sheet.append(impact);
  const motion = impact.animate(
    [
      { translate: "0 14px", scale: 0.6, opacity: 0 },
      { translate: "0 0", scale: 1, opacity: 1, offset: 0.23 },
      { translate: "0 -18px", scale: 1.3, opacity: 0 },
    ],
    { duration: 340 },
  );
  motion.onfinish = motion.oncancel = () => impact.remove();
}
export function coupling(root: HTMLElement) {
  const last = root.querySelector<HTMLElement>(
    ".nlTrain [data-wagon]:last-of-type",
  );
  if (!last || root.closest(".still7")) return;
  for (let i = 0; i < 7; i++) {
    const spark = document.createElement("span");
    spark.className = "spark10";
    last.append(spark);
    const anim = spark.animate(
      [
        { opacity: 1 },
        { translate: `${(i - 3) * 5}px ${-(i % 4) * 6 - 14}px`, opacity: 0 },
      ],
      { duration: 280 + i * 21 },
    );
    anim.onfinish = anim.oncancel = () => spark.remove();
  }
}
