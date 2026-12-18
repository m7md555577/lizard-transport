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

/* ------------------------------------------------------------ Hero truck */

/**
 * Hero photo with the site logo wrapped on the trailer side, replacing the
 * carrier branding in the original photo. Inline SVG so the logo panel can
 * follow the trailer's perspective exactly at every size: the cream panel
 * and the logo image are mapped onto the trailer quad (photo is 1280x852,
 * trailer side roughly x 212-545, y 190-500).
 */
export function HeroTruck() {
  return (
    <svg
      viewBox="0 0 1280 852"
      className="alive-hero-img block aspect-[4/3] w-full"
      role="img"
      aria-label="Semi-remorque Lazard Transport sur autoroute"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="trailer-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="55%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.14" />
        </linearGradient>
        <clipPath id="trailer-panel-clip">
          <polygon points="218,198 540,218 540,495 228,412" />
        </clipPath>
      </defs>
      <image href="/photos/road.jpg" x="0" y="0" width="1280" height="852" preserveAspectRatio="xMidYMid slice" />
      {/* cream wrap panel over the old carrier branding */}
      <polygon points="218,198 540,218 540,495 228,412" fill="#fce8bc" />
      <g clipPath="url(#trailer-panel-clip)">
        {/* logo mapped onto the trailer plane: (0,0)->(272,220) (500,0)->(492,233) (0,500)->(277,395) */}
        <image
          href="/logo.png"
          x="0"
          y="0"
          width="500"
          height="500"
          transform="matrix(0.48 0.028 0.01 0.38 262 212)"
        />
        {[285, 345, 405, 465].map((x) => (
          <line key={x} x1={x} y1={205} x2={x + 6} y2={490} stroke="#162c66" strokeOpacity="0.07" strokeWidth="7" />
        ))}
        <polygon points="218,198 540,218 540,495 228,412" fill="url(#trailer-shade)" />
        {/* navy stripe along the panel foot, following the trailer bottom edge */}
        <polygon points="228,394 540,474 540,495 228,412" fill="#1e3a8a" opacity="0.92" />
      </g>
      <polygon
        points="218,198 540,218 540,495 228,412"
        fill="none"
        stroke="#162c66"
        strokeOpacity="0.35"
        strokeWidth="2"
      />
    </svg>
  );
}
