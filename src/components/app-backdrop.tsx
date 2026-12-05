/**
 * Quiet background for the signed-in pages: the sign-in screen's shapes and
 * paws, scattered and faded so the board stays easy to read. Static (no
 * animation) and positioned behind everything.
 */
const COLORS = ["#14b8a6", "#f97362", "#fbbf24", "#60a5fa", "#a78bfa", "#f472b6", "#34d399", "#fb923c", "#22d3ee", "#c084fc"];
type Kind = "circle" | "square" | "pill" | "paw";
const KINDS: Kind[] = ["circle", "paw", "square", "pill", "circle", "paw"];

// Small seeded random so the pattern is the same on every load.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const rand = rng(7);
const SHAPES = Array.from({ length: 34 }, (_, i) => ({
  x: rand() * 100,
  y: rand() * 100,
  r: 14 + rand() * 30,
  tilt: (rand() - 0.5) * 40,
  kind: KINDS[i % KINDS.length],
  color: COLORS[Math.floor(rand() * COLORS.length)],
}));

function Shape({ kind, r, color }: { kind: Kind; r: number; color: string }) {
  if (kind === "circle") return <circle r={r} fill={color} />;
  if (kind === "square") return <rect x={-r * 0.78} y={-r * 0.78} width={r * 1.55} height={r * 1.55} rx={r * 0.35} fill={color} />;
  if (kind === "pill") return <rect x={-r} y={-r * 0.55} width={r * 2} height={r * 1.1} rx={r * 0.55} fill={color} />;
  return (
    <g fill={color}>
      <ellipse cx={0} cy={r * 0.25} rx={r * 0.55} ry={r * 0.45} />
      <circle cx={-r * 0.62} cy={-r * 0.25} r={r * 0.22} />
      <circle cx={-r * 0.22} cy={-r * 0.62} r={r * 0.24} />
      <circle cx={r * 0.22} cy={-r * 0.62} r={r * 0.24} />
      <circle cx={r * 0.62} cy={-r * 0.25} r={r * 0.22} />
    </g>
  );
}

export function AppBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <div className="absolute inset-0 bg-gradient-to-br from-teal-100 via-emerald-50 to-cyan-100 dark:from-[#0b1f1c] dark:via-[#0c1513] dark:to-[#0a1a22]" />
      <svg className="absolute inset-0 h-full w-full opacity-[0.32] dark:opacity-[0.2]" preserveAspectRatio="xMidYMid slice">
        {SHAPES.map((s, i) => (
          <svg key={i} x={`${s.x}%`} y={`${s.y}%`} overflow="visible">
            <g transform={`rotate(${s.kind === "paw" ? s.tilt / 2 : s.tilt})`}>
              <Shape kind={s.kind} r={s.r} color={s.color} />
            </g>
          </svg>
        ))}
      </svg>
    </div>
  );
}
