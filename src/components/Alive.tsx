import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/**
 * Lightweight "alive" motion for Lazard Transport: pure CSS/SVG animation,
 * no extra libraries. Every animation is disabled under
 * prefers-reduced-motion (see index.css) and Reveal/Counter fall back to
 * showing the final state immediately.
 */

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------------------------------------------------------------- Reveal */

/** Fades/slides its children in the first time they scroll into view. */
export function Reveal({
  children,
  delay = 0,
  className = "",
  as: _as,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion() || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`alive-reveal ${visible ? "is-visible" : ""} ${className}`}
      style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}

/* --------------------------------------------------------------- Counter */

/** Counts up to `value` when it scrolls into view. */
export function Counter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion() || typeof IntersectionObserver === "undefined") {
      setShown(value);
      return;
    }
    let raf = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        const start = performance.now();
        const duration = 1400;
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setShown(Math.round(value * eased));
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);

  return (
    <span ref={ref}>
      {shown}
      {suffix}
    </span>
  );
}

/* ------------------------------------------------------------ Hero scene */

function Wheel({ cx, cy, r = 13 }: { cx: number; cy: number; r?: number }) {
  return (
    <g className="alive-wheel">
      <circle cx={cx} cy={cy} r={r} fill="#0f172a" />
      <circle cx={cx} cy={cy} r={r * 0.55} fill="#e2e8f0" />
      <path
        d={`M ${cx - r * 0.55} ${cy} H ${cx + r * 0.55} M ${cx} ${cy - r * 0.55} V ${cy + r * 0.55}`}
        stroke="#64748b"
        strokeWidth={r * 0.22}
        strokeLinecap="round"
      />
      <circle cx={cx} cy={cy} r={r * 0.18} fill="#334155" />
    </g>
  );
}

/** One semi-truck, drawn facing right, origin at its rear-bottom corner. */
function Truck({
  body,
  cab,
  stripe,
  label,
  small = false,
}: {
  body: string;
  cab: string;
  stripe: string;
  label: string;
  small?: boolean;
}) {
  return (
    <g className="alive-bob">
      {/* trailer */}
      <rect x={0} y={-92} width={168} height={78} rx={7} fill={body} />
      <rect x={0} y={-40} width={168} height={10} fill={stripe} />
      <text
        x={84}
        y={-58}
        textAnchor="middle"
        fontFamily="Georgia, serif"
        fontWeight="700"
        fontSize={label.length > 10 ? 12.5 : small ? 15 : 17}
        fill={stripe}
        letterSpacing="1"
      >
        {label}
      </text>
      {/* cab */}
      <path
        d="M174 -14 V-66 q0-6 7-6 h26 q6 0 10 5 l17 24 q3 4 3 9 v20 z"
        fill={cab}
      />
      <path d="M186 -64 h19 q4 0 7 4 l12 17 h-38 z" fill="#bfdbfe" opacity="0.9" />
      <rect x={174} y={-26} width={63} height={6} fill={stripe} opacity="0.85" />
      {/* headlight beam */}
      <path d="M237 -22 L292 -12 L292 2 L237 -8 Z" fill="#fde68a" opacity="0.35" />
      <circle cx={235} cy={-16} r={4} fill="#fde68a" />
      {/* chassis + wheels */}
      <rect x={6} y={-16} width={228} height={6} rx={3} fill="#1e293b" />
      <Wheel cx={34} cy={-13} />
      <Wheel cx={62} cy={-13} />
      <Wheel cx={196} cy={-13} />
    </g>
  );
}

/**
 * Animated transport scene for the bottom of the hero: trucks driving on a
 * road with moving dashes, a train crossing behind, a plane with a dashed
 * route line, drifting clouds and layered hills. Decorative only.
 */
export function HeroScene() {
  return (
    <div className="alive-scene" aria-hidden="true">
      <svg
        viewBox="0 0 1200 250"
        preserveAspectRatio="xMidYMax slice"
        className="block h-[170px] w-full sm:h-[230px] lg:h-[300px]"
        role="presentation"
      >
        <defs>
          <linearGradient id="alive-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" className="alive-sky-top" />
            <stop offset="100%" className="alive-sky-bottom" />
          </linearGradient>
          <linearGradient id="alive-road" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>

        <rect x={0} y={0} width={1200} height={250} fill="url(#alive-sky)" />

        {/* sun / glow */}
        <circle cx={1055} cy={52} r={46} fill="#f4c06a" opacity="0.25" className="alive-glow" />
        <circle cx={1055} cy={52} r={26} fill="#f39c12" opacity="0.9" />

        {/* dashed air route + plane */}
        <path
          d="M-40 88 C 260 18, 620 118, 1240 34"
          fill="none"
          stroke="#1e3a8a"
          strokeWidth={2.5}
          strokeDasharray="2 12"
          strokeLinecap="round"
          opacity="0.45"
          className="alive-route-line"
        />
        <g className="alive-plane">
          <path
            d="M0 0 L34 7 L52 2 L40 12 L46 22 L38 21 L30 14 L8 17 L2 24 L-2 23 L1 13 L-12 10 Z"
            fill="#1e3a8a"
            transform="scale(1.15)"
          />
        </g>

        {/* clouds */}
        <g fill="#ffffff" opacity="0.85" className="alive-cloud alive-cloud-1">
          <ellipse cx={180} cy={46} rx={52} ry={16} />
          <ellipse cx={215} cy={36} rx={36} ry={14} />
        </g>
        <g fill="#ffffff" opacity="0.6" className="alive-cloud alive-cloud-2">
          <ellipse cx={640} cy={30} rx={44} ry={13} />
          <ellipse cx={668} cy={22} rx={28} ry={11} />
        </g>
        <g fill="#ffffff" opacity="0.5" className="alive-cloud alive-cloud-3">
          <ellipse cx={920} cy={70} rx={38} ry={11} />
        </g>

        {/* far hills + city silhouette (slow parallax layer) */}
        <g className="alive-hills">
          <path
            d="M0 168 L140 118 L300 158 L470 104 L640 152 L820 112 L990 156 L1200 120 L1200 250 L0 250 Z"
            fill="#1e3a8a"
            opacity="0.16"
          />
          <g fill="#162c66" opacity="0.28">
            <rect x={86} y={128} width={26} height={52} />
            <rect x={118} y={142} width={18} height={38} />
            <rect x={520} y={122} width={30} height={58} />
            <rect x={556} y={140} width={18} height={40} />
            <rect x={884} y={130} width={24} height={50} />
            {/* port cranes */}
            <path d="M700 180 V118 h64 M700 118 l40 26 M764 118 v22" stroke="#162c66" strokeWidth={6} fill="none" />
            <rect x={754} y={140} width={20} height={14} />
          </g>
        </g>

        {/* elevated rail line + train crossing the other way */}
        <rect x={0} y={172} width={1200} height={5} fill="#475569" opacity="0.55" />
        <g className="alive-train">
          <g className="alive-bob-soft">
            {[0, 1, 2].map((i) => (
              <g key={i} transform={`translate(${i * 118} 0)`}>
                <rect x={0} y={-34} width={108} height={30} rx={5} fill={i === 1 ? "#f39c12" : "#1e3a8a"} />
                <rect x={8} y={-27} width={92} height={7} rx={3} fill="#ffffff" opacity="0.35" />
              </g>
            ))}
            <path d="M354 -4 V-30 q0-4 5-4 h20 l16 18 q3 3 3 7 v5 z" fill="#162c66" />
            <circle cx={30} cy={-2} r={6} fill="#0f172a" />
            <circle cx={86} cy={-2} r={6} fill="#0f172a" />
            <circle cx={148} cy={-2} r={6} fill="#0f172a" />
            <circle cx={204} cy={-2} r={6} fill="#0f172a" />
            <circle cx={266} cy={-2} r={6} fill="#0f172a" />
            <circle cx={322} cy={-2} r={6} fill="#0f172a" />
            <circle cx={378} cy={-2} r={6} fill="#0f172a" />
          </g>
        </g>

        {/* road */}
        <rect x={0} y={196} width={1200} height={54} fill="url(#alive-road)" />
        <rect x={0} y={196} width={1200} height={4} fill="#f4c06a" opacity="0.8" />
        <line
          x1={-60}
          y1={224}
          x2={1260}
          y2={224}
          stroke="#f8fafc"
          strokeWidth={5}
          strokeDasharray="46 34"
          className="alive-road-dashes"
        />

        {/* trucks: far lane smaller/slower, near lane bigger/faster */}
        <g className="alive-drive alive-drive-far">
          <g transform="translate(0 216) scale(0.62)">
            <Truck body="#ffffff" cab="#f39c12" stripe="#1e3a8a" label="LAZARD" small />
          </g>
        </g>
        <g className="alive-drive alive-drive-near">
          <g transform="translate(0 248) scale(0.92)">
            <Truck body="#1e3a8a" cab="#162c66" stripe="#f4c06a" label="LAZARD TRANSPORT" />
          </g>
        </g>
        <g className="alive-drive alive-drive-mid">
          <g transform="translate(0 238) scale(0.74)">
            <Truck body="#f39c12" cab="#ffffff" stripe="#162c66" label="EXPRESS" small />
          </g>
        </g>
      </svg>
    </div>
  );
}
