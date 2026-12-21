"use client";

import { MotionConfig } from "motion/react";

export function PremiumShell({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
