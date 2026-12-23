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
  // Start at the real value: no 0 flash, and the correct number shows
  // even if the animation never runs. Animation replays from a low
  // start only once the counter is actually on screen.
  const [shown, setShown] = useState(value);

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
        setShown(0);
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
          <polygon points="208,208 538,222 538,498 214,428" />
        </clipPath>
      </defs>
      <image href="/photos/road.jpg" x="0" y="0" width="1280" height="852" preserveAspectRatio="xMidYMid slice" />
      {/* Trailer wrap: panel follows the trailer quad; the logo is printed
          INTO it (multiply blend + panel shading + curtain ribs over it),
          not pasted on as a flat sticker. */}
      <polygon points="208,208 538,222 538,498 214,428" fill="#f3dfae" />
      <g clipPath="url(#trailer-panel-clip)">
        <image
          href="/logo.png"
          x="0"
          y="0"
          width="500"
          height="500"
          opacity="0.92"
          style={{ mixBlendMode: "multiply" }}
          transform="matrix(0.40 0.018 -0.015 0.40 273 240)"
        />
        {/* curtain-side ribs + light falloff over the print */}
        {[252, 285, 318, 351, 384, 417, 450, 483, 516].map((x) => (
          <g key={x}>
            <line x1={x} y1={200} x2={x + 8} y2={500} stroke="#7c5a12" strokeOpacity="0.13" strokeWidth="5" />
            <line x1={x + 4} y1={200} x2={x + 12} y2={500} stroke="#ffffff" strokeOpacity="0.16" strokeWidth="3" />
          </g>
        ))}
        <polygon points="208,208 538,222 538,498 214,428" fill="url(#trailer-shade)" />
        {/* soft shadow where the trailer meets the cab / lower rail */}
        <polygon points="505,216 540,218 540,495 505,478" fill="#000000" opacity="0.10" />
        <polygon points="214,410 538,480 538,498 214,428" fill="#1e3a8a" opacity="0.92" />
      </g>
      <polygon
        points="208,208 538,222 538,498 214,428"
        fill="none"
        stroke="#162c66"
        strokeOpacity="0.28"
        strokeWidth="2"
      />
      <polygon points="538,205 728,194 728,236 538,246" fill="#f3dfae" />
      {/* Cab de-branding within the existing photo: navy sun-visor band with
          our name replaces the carrier lettering; roof-deflector and door
          lettering are painted out in cab white; the grille star becomes a
          plain navy badge. */}
      <g aria-hidden>
        <polygon points="665,328 878,318 882,368 670,378" fill="#101418" />
        <text x="790" y="358" textAnchor="middle" fontFamily="'Source Sans 3', sans-serif" fontWeight="800" fontSize="25" letterSpacing="3" fill="#f4c06a" transform="rotate(-2 790 358)">LAZARD</text>
        <polygon points="615,228 775,222 780,255 620,258" fill="#f4f6f8" opacity="0.98" />
        <polygon points="568,318 655,330 655,348 568,336" fill="#f7f9fa" opacity="0.97" />
        <polygon points="520,340 580,338 578,485 522,482" fill="#f7f9fa" opacity="0.96" />
        <polygon points="575,358 625,356 622,462 576,460" fill="#f7f9fa" opacity="0.97" />
        <polygon points="592,460 688,452 690,545 594,550" fill="#f7f9fa" opacity="0.97" />
        <polygon points="692,478 722,476 722,532 694,532" fill="#eef1f3" opacity="0.96" />
        <polygon points="810,474 885,470 886,496 812,498" fill="#eef1f3" opacity="0.96" />
        <circle cx="796" cy="516" r="30" fill="#162c66" stroke="#d7dde3" strokeWidth="3" />
        <text x="796" y="525" textAnchor="middle" fontFamily="'Fraunces', Georgia, serif" fontWeight="700" fontSize="24" fill="#f4c06a">L</text>
      </g>
    </svg>
  );
}
