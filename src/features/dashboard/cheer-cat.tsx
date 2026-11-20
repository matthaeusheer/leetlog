/**
 * A small cat peeking over a sign. Pure SVG; colors adapt to light/dark via
 * the scoped styles below. It blinks every few seconds (transform only),
 * and holds still for people who prefer reduced motion.
 */
export function CheerCat({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 110"
      className={className}
      role="img"
      aria-label="A cute cat holding a sign that says: You’re awesome."
    >
      <style>{`
        .cat { --body: oklch(0.76 0.065 250); --line: oklch(0.3 0.035 255); --eye: oklch(0.2 0.02 260);
               --pink: oklch(0.86 0.07 10); --blush: oklch(0.8 0.1 12); --sign: var(--gray-2); --sign-line: var(--line);
               --sparkle: oklch(0.82 0.13 75); }
        .dark .cat { --body: oklch(0.7 0.06 250); --line: oklch(0.24 0.03 255); --eye: oklch(0.17 0.02 260);
                     --sign: var(--gray-3); --sign-line: var(--gray-7); }
        .cat .eyes { transform-box: fill-box; transform-origin: center; animation: cat-blink 5.5s infinite; }
        @keyframes cat-blink { 0%, 93%, 100% { transform: scaleY(1); } 95.5% { transform: scaleY(0.1); } }
        @media (prefers-reduced-motion: reduce) { .cat .eyes { animation: none; } }
      `}</style>
      <g className="cat" strokeLinecap="round" strokeLinejoin="round">
        {/* Tail, curling up behind the sign */}
        <path
          d="M76 84 C 54 80, 42 62, 46 44 C 49 30, 62 27, 64 37 C 66 46, 56 47, 56 40"
          fill="none"
          stroke="var(--line)"
          strokeWidth="13"
        />
        <path
          d="M76 84 C 54 80, 42 62, 46 44 C 49 30, 62 27, 64 37 C 66 46, 56 47, 56 40"
          fill="none"
          stroke="var(--body)"
          strokeWidth="8"
        />

        {/* Head and body, with pointy ears */}
        <path
          d="M80 88 C 75 66, 75 46, 84 35 L 90 11 C 91 7, 95 6, 97 9 L 111 25 C 121 22, 133 22, 143 25 L 157 9 C 159 6, 163 7, 164 11 L 170 35 C 179 46, 179 66, 174 88 Z"
          fill="var(--body)"
          stroke="var(--line)"
          strokeWidth="3"
        />
        <path d="M93 15 L 105 27 C 99 29, 95 32, 91 35 Z" fill="var(--pink)" />
        <path d="M161 15 L 149 27 C 155 29, 159 32, 163 35 Z" fill="var(--pink)" />

        {/* Big glossy eyes */}
        <g className="eyes">
          <circle cx="108" cy="54" r="11.5" fill="var(--eye)" />
          <circle cx="146" cy="54" r="11.5" fill="var(--eye)" />
          <circle cx="112.5" cy="49" r="4" fill="#fff" />
          <circle cx="150.5" cy="49" r="4" fill="#fff" />
          <circle cx="104.5" cy="59" r="1.8" fill="#fff" />
          <circle cx="142.5" cy="59" r="1.8" fill="#fff" />
        </g>

        {/* Blush, nose, little "w" mouth, whiskers */}
        <ellipse cx="95" cy="66" rx="7" ry="3.8" fill="var(--blush)" opacity="0.85" />
        <ellipse cx="159" cy="66" rx="7" ry="3.8" fill="var(--blush)" opacity="0.85" />
        <path
          d="M124.5 62 Q127 60.2 129.5 62 Q128 65 127 65 Q126 65 124.5 62 Z"
          fill="var(--line)"
        />
        <path
          d="M121.5 67 Q124.3 70.5 127 67 Q129.7 70.5 132.5 67"
          fill="none"
          stroke="var(--line)"
          strokeWidth="1.8"
        />
        <path d="M83 62 L 72 60 M83 67 L 73 69" stroke="var(--line)" strokeWidth="1.6" />
        <path d="M171 62 L 182 60 M171 67 L 181 69" stroke="var(--line)" strokeWidth="1.6" />

        {/* The sign */}
        <rect
          x="22"
          y="83"
          width="176"
          height="25"
          rx="12.5"
          fill="var(--sign)"
          stroke="var(--sign-line)"
          strokeWidth="2.5"
        />
        <text
          x="110"
          y="100.5"
          textAnchor="middle"
          fill="var(--gray-12)"
          fontSize="13"
          fontWeight="650"
          letterSpacing="0.2"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          You’re awesome.
        </text>

        {/* Paws resting on the sign */}
        <ellipse
          cx="104"
          cy="82"
          rx="10.5"
          ry="7.5"
          fill="var(--body)"
          stroke="var(--line)"
          strokeWidth="2.5"
        />
        <ellipse
          cx="150"
          cy="82"
          rx="10.5"
          ry="7.5"
          fill="var(--body)"
          stroke="var(--line)"
          strokeWidth="2.5"
        />
        <path
          d="M100.5 85.5 L 100.5 88.5 M107.5 85.5 L 107.5 88.5 M146.5 85.5 L 146.5 88.5 M153.5 85.5 L 153.5 88.5"
          stroke="var(--line)"
          strokeWidth="1.5"
        />

        {/* Sparkles */}
        <path
          d="M194 22 L 196 28 L 202 30 L 196 32 L 194 38 L 192 32 L 186 30 L 192 28 Z"
          fill="var(--sparkle)"
        />
        <path
          d="M203 50 L 204 53 L 207 54 L 204 55 L 203 58 L 202 55 L 199 54 L 202 53 Z"
          fill="var(--sparkle)"
          opacity="0.8"
        />
        <path
          d="M30 22 L 31.2 25.8 L 35 27 L 31.2 28.2 L 30 32 L 28.8 28.2 L 25 27 L 28.8 25.8 Z"
          fill="var(--sparkle)"
          opacity="0.7"
        />
      </g>
    </svg>
  );
}
