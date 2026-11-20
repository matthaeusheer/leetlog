import { Fredoka } from "next/font/google";

// Rounded, friendly lettering for the sign only (self-hosted by next/font).
const fredoka = Fredoka({ subsets: ["latin"], weight: "600", display: "swap" });

/**
 * A small cat peeking over a paper sign. Pure SVG; colors adapt to light and
 * dark via the scoped styles below, sparkles use the heatmap's orange ramp.
 * It blinks every few seconds (transform only) and holds still for people
 * who prefer reduced motion.
 */
export function CheerCat({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 112"
      className={className}
      role="img"
      aria-label="A cute cat holding a sign that says: You’re awesome."
    >
      <style>{`
        .cat { --body: oklch(0.77 0.065 250); --line: oklch(0.3 0.035 255); --eye: oklch(0.2 0.02 260);
               --pink: oklch(0.85 0.075 8); --blush: oklch(0.79 0.11 10);
               --paper: oklch(0.97 0.025 85); --ink: oklch(0.3 0.035 255); }
        .dark .cat { --body: oklch(0.71 0.06 250); --line: oklch(0.22 0.03 255); --eye: oklch(0.17 0.02 260);
                     --paper: oklch(0.33 0.03 70); --ink: oklch(0.94 0.02 85); }
        .cat .eyes { transform-box: fill-box; transform-origin: center; animation: cat-blink 5.5s infinite; }
        @keyframes cat-blink { 0%, 93%, 100% { transform: scaleY(1); } 95.5% { transform: scaleY(0.1); } }
        @media (prefers-reduced-motion: reduce) { .cat .eyes { animation: none; } }
      `}</style>
      <g className="cat" strokeLinecap="round" strokeLinejoin="round">
        {/* Tail, curling up behind the sign */}
        <path
          d="M62 86 C 40 82, 29 66, 32 50 C 34 37, 47 34, 49 43 C 51 51, 42 52, 43 46"
          fill="none"
          stroke="var(--line)"
          strokeWidth="13"
        />
        <path
          d="M62 86 C 40 82, 29 66, 32 50 C 34 37, 47 34, 49 43 C 51 51, 42 52, 43 46"
          fill="none"
          stroke="var(--body)"
          strokeWidth="8"
        />

        {/* Round head with pointy ears and puffy cheek fluff */}
        <path
          d="M60 90 C 55 80, 51 72, 54 66 L 49 63 L 55 59 C 53 50, 57 41, 64 35 L 69 13 C 70 9, 74 8, 76 11 L 89 25 C 96 23, 104 23, 111 25 L 124 11 C 126 8, 130 9, 131 13 L 136 35 C 143 41, 147 50, 145 59 L 151 63 L 146 66 C 149 72, 145 80, 140 90 Z"
          fill="var(--body)"
          stroke="var(--line)"
          strokeWidth="3"
        />
        <path d="M72 16 L 83 27 C 77 29, 73 32, 69 35 Z" fill="var(--pink)" />
        <path d="M128 16 L 117 27 C 123 29, 127 32, 131 35 Z" fill="var(--pink)" />
        {/* Hair tuft */}
        <path
          d="M95 25 Q 97 18 100 24 Q 102 17 105 25"
          fill="none"
          stroke="var(--line)"
          strokeWidth="2"
        />

        {/* Big, low-set glossy eyes */}
        <g className="eyes">
          <circle cx="84" cy="56" r="12.5" fill="var(--eye)" />
          <circle cx="116" cy="56" r="12.5" fill="var(--eye)" />
          <circle cx="88.5" cy="50.5" r="4.5" fill="#fff" />
          <circle cx="120.5" cy="50.5" r="4.5" fill="#fff" />
          <circle cx="79.5" cy="61" r="2" fill="#fff" />
          <circle cx="111.5" cy="61" r="2" fill="#fff" />
          <circle cx="90" cy="60" r="1" fill="#fff" opacity="0.8" />
          <circle cx="122" cy="60" r="1" fill="#fff" opacity="0.8" />
        </g>

        {/* Blush, tiny nose, little "w" mouth, whiskers */}
        <ellipse cx="69" cy="69" rx="7.5" ry="4.2" fill="var(--blush)" opacity="0.8" />
        <ellipse cx="131" cy="69" rx="7.5" ry="4.2" fill="var(--blush)" opacity="0.8" />
        <path
          d="M98 65 Q 100 63.5 102 65 Q 100.8 67.4 100 67.4 Q 99.2 67.4 98 65 Z"
          fill="var(--line)"
        />
        <path
          d="M95.5 69.5 Q 97.8 72.5 100 69.8 Q 102.2 72.5 104.5 69.5"
          fill="none"
          stroke="var(--line)"
          strokeWidth="1.7"
        />
        <path d="M58 66 L 47 64.5 M58 71 L 48 73" stroke="var(--line)" strokeWidth="1.5" />
        <path d="M142 66 L 153 64.5 M142 71 L 152 73" stroke="var(--line)" strokeWidth="1.5" />

        {/* The sign: a slightly tilted paper card */}
        <g transform="rotate(-2.5 100 94)">
          <rect
            x="20"
            y="83"
            width="160"
            height="22"
            rx="4.5"
            fill="var(--paper)"
            stroke="var(--line)"
            strokeWidth="2.5"
          />
          <text
            x="100"
            y="98.6"
            textAnchor="middle"
            fill="var(--ink)"
            fontSize="12.5"
            letterSpacing="0.3"
            className={fredoka.className}
          >
            You’re awesome.
          </text>
        </g>

        {/* Paws resting on the sign, with pink toe beans */}
        {[84, 116].map((x) => (
          <g key={x}>
            <ellipse
              cx={x}
              cy="83"
              rx="10"
              ry="7.5"
              fill="var(--body)"
              stroke="var(--line)"
              strokeWidth="2.5"
            />
            <ellipse cx={x} cy="85" rx="2.8" ry="2" fill="var(--pink)" />
            <circle cx={x - 4.2} cy="81.3" r="1.35" fill="var(--pink)" />
            <circle cx={x} cy="80" r="1.35" fill="var(--pink)" />
            <circle cx={x + 4.2} cy="81.3" r="1.35" fill="var(--pink)" />
          </g>
        ))}

        {/* A floating heart and sparkles in the heatmap's orange ramp */}
        <path
          d="M156 25 C 156 21.5, 160.5 20.5, 162 23.8 C 163.5 20.5, 168 21.5, 168 25 C 168 28.5, 162 32, 162 32 C 162 32, 156 28.5, 156 25 Z"
          fill="var(--blush)"
        />
        <path
          d="M178 40 L 180 46 L 186 48 L 180 50 L 178 56 L 176 50 L 170 48 L 176 46 Z"
          fill="var(--heat-3)"
        />
        <path
          d="M187 66 L 188 69 L 191 70 L 188 71 L 187 74 L 186 71 L 183 70 L 186 69 Z"
          fill="var(--heat-2)"
        />
        <path
          d="M20 26 L 21.3 30 L 25.3 31.3 L 21.3 32.6 L 20 36.6 L 18.7 32.6 L 14.7 31.3 L 18.7 30 Z"
          fill="var(--heat-4)"
        />
      </g>
    </svg>
  );
}
