"use client";

/**
 * App-wide Motion settings. `reducedMotion="user"` makes every Motion animation
 * honour prefers-reduced-motion (transforms are skipped, opacity still fades).
 */
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

export default function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ ease: [0.16, 1, 0.3, 1], duration: 0.6 }}>
      {children}
    </MotionConfig>
  );
}
