import { useId } from "react";

// A brush-drawn ensō: one open circle, heavy where the brush lands and thinning to a dry tail.
// Traditionally an open circle stands for incompleteness, which suits a practice drill.
// `progress` (0 to 1) reveals more of the stroke; `draw` plays the one-time draw-in used on the landing page.

const CX = 64;
const CY = 64;
const START = (-105 * Math.PI) / 180;
const SWEEP = (335 * Math.PI) / 180;
const STEPS = 120;

const f = (n: number) => n.toFixed(2);
const radius = (t: number) => 50 - 6 * t; // spirals slightly inward, like a real stroke
const width = (t: number) => 3 + 9 * (1 - t ** 1.6) + 1.2 * Math.sin(11 * t);
const point = (t: number, offset: number): [number, number] => {
  const a = START + SWEEP * t;
  const r = radius(t) + offset;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
};

const ts = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
const outer = ts.map((t) => point(t, width(t) / 2));
const inner = ts.map((t) => point(t, -width(t) / 2)).reverse();
const SHAPE = `M${[...outer, ...inner].map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z`;
const CENTRE = `M${ts.map((t) => point(t, 0)).map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}`;
const [startX, startY] = point(0, 0);
const [endX, endY] = point(1, 0);

type Props = {
  className?: string;
  progress?: number;
  draw?: boolean;
};

export function Enso({ className, progress, draw }: Props) {
  const id = useId();
  // Start as a visible arc, never a stray dot, and close the ring when progress reaches 1.
  const reveal = progress === undefined ? 1 : 0.28 + Math.min(Math.max(progress, 0), 1) * 0.72;
  return (
    <svg viewBox="0 0 128 128" fill="none" aria-hidden="true" className={className}>
      <defs>
        {/* The stroke is revealed by a mask, so the tapered shape can still "draw" along its length. */}
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="128" height="128">
          <path
            d={CENTRE}
            pathLength={1}
            stroke="white"
            strokeWidth={30}
            strokeLinecap="round"
            className={draw ? "enso-draw" : undefined}
            style={{
              strokeDasharray: `${reveal} 2`,
              transition: progress === undefined ? undefined : "stroke-dasharray 700ms ease",
            }}
          />
        </mask>
      </defs>
      <g mask={`url(#${id})`} fill="currentColor">
        <path d={SHAPE} />
        <circle cx={f(startX)} cy={f(startY)} r={width(0) / 2} />
        <circle cx={f(endX)} cy={f(endY)} r={width(1) / 2} />
      </g>
    </svg>
  );
}
