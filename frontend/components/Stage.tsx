"use client";

/**
 * Pieces of the club, shared by home and login.
 *
 * - <Spotlight>: a warm cone from the rig with a pool on the floor. It eases
 *   toward the pointer on fine-pointer devices; elsewhere (and with reduced
 *   motion) it holds its resting mark.
 * - <NeonSign>: lettering that powers on like a tube (stutter, catch, hold),
 *   then buzzes now and then. The authored motion moment of the site.
 * - <MicStand>: drawn microphone on a stand, sitting in the pool of light.
 * - <Reveal>: scroll-in for content blocks, from an already-visible start.
 */
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import { cn } from "@/lib/utils";

// ---------- Spotlight ----------

export function Spotlight({
  restX = 0.72,
  restY = 0.62,
  className,
}: {
  /** Resting spot centre, as a fraction of the parent box. */
  restX?: number;
  restY?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const x = useMotionValue(restX * 100);
  const y = useMotionValue(restY * 100);
  const sx = useSpring(x, { stiffness: 60, damping: 20, mass: 0.9 });
  const sy = useSpring(y, { stiffness: 60, damping: 20, mass: 0.9 });

  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el || reduce || !window.matchMedia("(pointer: fine)").matches) return;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      // Follow loosely: the light drifts toward the pointer, never snaps to it.
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      x.set((restX * 0.45 + px * 0.55) * 100);
      y.set((restY * 0.55 + py * 0.45) * 100);
    };
    const onLeave = () => {
      x.set(restX * 100);
      y.set(restY * 100);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [reduce, restX, restY, x, y]);

  const pool = useMotionTemplate`radial-gradient(ellipse 34% 26% at ${sx}% ${sy}%, rgb(255 214 150 / 0.30), rgb(255 196 107 / 0.10) 45%, transparent 72%)`;
  const beam = useMotionTemplate`conic-gradient(from 180deg at ${sx}% -12%, transparent 0deg, transparent 165deg, rgb(255 220 170 / 0.10) 172deg, rgb(255 230 190 / 0.16) 180deg, rgb(255 220 170 / 0.10) 188deg, transparent 195deg, transparent 360deg)`;

  return (
    <div ref={ref} aria-hidden className={cn("pointer-events-none absolute inset-0", className)}>
      <motion.div className="absolute inset-0 mix-blend-screen blur-[2px]" style={{ background: beam }} />
      <motion.div className="absolute inset-0 mix-blend-screen" style={{ background: pool }} />
      {/* The room falls off into dark at the edges */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_90%_75%_at_60%_45%,transparent_35%,rgb(15_10_18/0.88)_100%)]" />
    </div>
  );
}

// ---------- Neon sign ----------

/** Opacity of the lit tube while it powers on: stutter, catch, hold. */
const POWER_ON = [0, 0.9, 0.1, 0.1, 1, 0.35, 1, 0.75, 1];
const POWER_TIMES = [0, 0.06, 0.12, 0.3, 0.36, 0.48, 0.55, 0.8, 1];

export function NeonSign({
  children,
  delay = 0.25,
  duration = 1.5,
  className,
  litClassName = "neon",
  offColor = "rgb(255 62 154 / 0.16)",
}: {
  children: ReactNode;
  delay?: number;
  duration?: number;
  className?: string;
  litClassName?: string;
  /** Colour of the glass before it lights. */
  offColor?: string;
}) {
  const reduce = useReducedMotion();
  const [warm, setWarm] = useState(false);

  return (
    <span className={cn("relative inline-block", className)}>
      {/* The unlit glass, always there (and what assistive tech reads) */}
      <span className={cn("block", litClassName)} style={{ color: offColor, textShadow: "none" }}>
        {children}
      </span>
      {/* The lit tube on top of it */}
      <motion.span
        aria-hidden
        className={cn("absolute inset-0 block", litClassName, warm && "buzz")}
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: reduce ? 1 : POWER_ON }}
        transition={reduce ? { duration: 0 } : { delay, duration, times: POWER_TIMES, ease: "linear" }}
        onAnimationComplete={() => setWarm(true)}
      >
        {children}
      </motion.span>
    </span>
  );
}

// ---------- Mic stand ----------

export function MicStand({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 420" className={className} fill="none" aria-hidden>
      <defs>
        <linearGradient id="mic-metal" x1="0" x2="1">
          <stop offset="0" stopColor="#2a2230" />
          <stop offset="0.45" stopColor="#8c7f92" />
          <stop offset="0.6" stopColor="#d9cfdc" />
          <stop offset="1" stopColor="#2a2230" />
        </linearGradient>
        <linearGradient id="mic-head" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#efe5f0" />
          <stop offset="0.5" stopColor="#7d7183" />
          <stop offset="1" stopColor="#231b28" />
        </linearGradient>
        <pattern id="mic-mesh" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0v5" stroke="#0f0a12" strokeOpacity=".55" strokeWidth="1.2" />
        </pattern>
        <radialGradient id="mic-floor" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity=".7" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* shadow on the floor */}
      <ellipse cx="80" cy="408" rx="70" ry="9" fill="url(#mic-floor)" />
      {/* base */}
      <path d="M38 404c4-12 24-18 42-18s38 6 42 18z" fill="url(#mic-metal)" />
      {/* pole */}
      <rect x="77" y="132" width="6" height="262" rx="3" fill="url(#mic-metal)" />
      <rect x="74" y="250" width="12" height="16" rx="3" fill="#1c1520" stroke="#8c7f92" strokeOpacity=".5" />
      {/* clip and cable */}
      <path d="M80 132c0-10 0-14 4-20" stroke="#8c7f92" strokeWidth="5" strokeLinecap="round" />
      <path d="M84 120c22 40-30 90 6 150s-14 110 14 138" stroke="#120c16" strokeWidth="3" strokeLinecap="round" opacity=".9" />
      {/* handle */}
      <path d="M78 116l20-48 12 5-16 49z" fill="#1a1420" stroke="#6f5f76" strokeOpacity=".6" />
      {/* head */}
      <g transform="rotate(22 112 48)">
        <rect x="90" y="16" width="44" height="58" rx="22" fill="url(#mic-head)" />
        <rect x="90" y="16" width="44" height="58" rx="22" fill="url(#mic-mesh)" />
        <rect x="89" y="54" width="46" height="6" rx="3" fill="#2a2230" />
        <path d="M101 24c6-4 14-4 20 0" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

// ---------- Reveal ----------

export function Reveal({
  children,
  delay = 0,
  y = 22,
  className,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0.35, y, filter: "blur(3px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ delay, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
