// Each piece is drawn around its hook at x = 0, so all of them share the same swinging point.
const PIECES = [
  { x: 45, outline: "M-6 22 L-24 32 L-18 46 L-13 43 V72 H13 V43 L18 46 L24 32 L6 22 Q0 29 -6 22 Z", fill: "#dbe4ea" },
  { x: 110, outline: "M-7 22 L-11 34 L-9 50 L-22 88 Q0 95 22 88 L9 50 L11 34 L7 22 Q0 31 -7 22 Z M-9 50 H9", fill: "#f0d9d0" },
  { x: 175, outline: "M-11 24 H11 V30 L20 74 Q0 80 -20 74 L-11 30 Z M-11 30 H11", fill: "#e5dfd0" },
];

/** Shown while a page loads: a few clothes swinging on a rail. */
export default function PageLoading() {
  return (
    <div role="status" className="flex flex-col items-center py-24 text-stone-500">
      <svg viewBox="0 0 220 110" aria-hidden="true" className="w-56 text-stone-700" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 8 H212" />
        {PIECES.map(({ x, outline, fill }, i) => (
          <g key={x} transform={`translate(${x} 8)`}>
            {/* Different starting points, so the pieces don't move like one block. */}
            <g className="swing" style={{ animationDelay: `${i * -0.55}s` }}>
              <path d="M-3 -1 A3.5 3.5 0 1 1 0 4 V10 M0 10 L-15 22 M0 10 L15 22" className="text-[#b5674d]" stroke="currentColor" />
              <path d={outline} fill={fill} />
            </g>
          </g>
        ))}
      </svg>
      <p className="mt-4">Just a moment…</p>
    </div>
  );
}
