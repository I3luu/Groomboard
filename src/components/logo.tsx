"use client";

import { motion } from "motion/react";
import { GLASS_SLAB_PAW } from "./logo-data";

/**
 * Nav logo: our paw mark rendered by the ReactDrops Glass Slab Logo component
 * (ray-traced glass discs, ocean tints), captured as a still image so it stays
 * cheap at nav-bar size. Eases in on first paint and tilts a little on hover.
 */
export function GlassSlabLogo({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <motion.span
      className={`glass-slab relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      initial={{ opacity: 0, y: 6, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      whileHover={{ rotate: 6, scale: 1.06 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Grooming Credits"
      role="img"
    >
      <img src={GLASS_SLAB_PAW} alt="" width={size} height={size} draggable={false} className="h-full w-full select-none object-contain" />
    </motion.span>
  );
}
