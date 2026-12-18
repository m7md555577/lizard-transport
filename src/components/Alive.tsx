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
      { threshold: 0.05, rootMargin: "0px 0px 4% 0px" },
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
        const duration = 700;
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
      <rect x={0} y={-92} width={168} height={78} rx={5} fill={body} stroke="#162c66" strokeOpacity="0.25" />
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
      <circle cx={235} cy={-16} r={3.5} fill="#fde68a" />
      {/* chassis + wheels */}
      <rect x={6} y={-16} width={228} height={6} rx={3} fill="#1e293b" />
      <Wheel cx={34} cy={-13} />
      <Wheel cx={62} cy={-13} />
      <Wheel cx={196} cy={-13} />
    </g>
  );
}

/**
 * Calm road strip at the bottom of the hero: two small trucks driving
 * slowly past a low skyline. Decorative only; Che asked for moving
 * trucks, kept small and slow so the page still reads as a school site.
 */
export function HeroScene() {
  return (
    <div className="alive-scene" aria-hidden="true">
      <svg
        viewBox="0 0 1200 150"
        preserveAspectRatio="xMidYMax slice"
        className="block h-[92px] w-full sm:h-[116px]"
        role="presentation"
      >
        <defs>
          <linearGradient id="alive-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" className="alive-sky-top" />
            <stop offset="100%" className="alive-sky-bottom" />
          </linearGradient>
        </defs>

        <rect x={0} y={0} width={1200} height={150} fill="url(#alive-sky)" />

        {/* low, quiet skyline: warehouses, a crane, a few trees */}
        <g fill="#162c66" opacity="0.14">
          <rect x={60} y={72} width={120} height={34} />
          <path d="M52 72 L120 52 L188 72 Z" />
          <rect x={430} y={80} width={90} height={26} />
          <path d="M424 80 L475 64 L526 80 Z" />
          <rect x={900} y={74} width={130} height={32} />
          <path d="M892 74 L965 54 L1038 74 Z" />
          <path d="M700 106 V48 h72 M700 48 l44 24 M772 48 v18" stroke="#162c66" strokeWidth={5} fill="none" />
          <rect x={763} y={66} width={18} height={12} />
        </g>
        <g fill="#1e3a8a" opacity="0.22">
          {[250, 330, 590, 640, 1090].map((x) => (
            <g key={x}>
              <rect x={x - 2} y={92} width={4} height={14} />
              <circle cx={x} cy={84} r={13} />
            </g>
          ))}
        </g>

        {/* road */}
        <rect x={0} y={106} width={1200} height={44} fill="#26324a" />
        <rect x={0} y={106} width={1200} height={3} fill="#f4c06a" opacity="0.75" />
        <line
          x1={-60}
          y1={129}
          x2={1260}
          y2={129}
          stroke="#e2e8f0"
          strokeWidth={3.5}
          strokeDasharray="38 30"
          className="alive-road-dashes"
        />

        {/* two trucks, same scale family, slow */}
        <g className="alive-drive alive-drive-far">
          <g transform="translate(0 140) scale(0.5)">
            <Truck body="#ffffff" cab="#162c66" stripe="#b45309" label="LAZARD" small />
          </g>
        </g>
        <g className="alive-drive alive-drive-near">
          <g transform="translate(0 148) scale(0.6)">
            <Truck body="#1e3a8a" cab="#162c66" stripe="#f4c06a" label="LAZARD TRANSPORT" />
          </g>
        </g>
      </svg>
    </div>
  );
}
