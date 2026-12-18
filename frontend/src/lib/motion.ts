import type { Transition } from "framer-motion";

export const EASE_STANDARD: [number, number, number, number] = [0.4, 0, 0.2, 1];
export const EASE_OUT_SOFT: [number, number, number, number] = [0.33, 1, 0.68, 1];
export const EASE_IN_OUT_SOFT: [number, number, number, number] = [0.65, 0, 0.35, 1];

export const DURATION = {
  fast: 0.22,
  base: 0.34,
  slow: 0.46,
  exit: 0.22,
} as const;

export const SPRING_LAYOUT: Transition = {
  type: "spring",
  stiffness: 260,
  damping: 32,
  mass: 0.9,
};

export const SPRING_POP: Transition = {
  type: "spring",
  stiffness: 240,
  damping: 30,
  mass: 0.9,
};

export const SPRING_MODAL: Transition = {
  type: "spring",
  stiffness: 200,
  damping: 30,
  mass: 1,
};

export const overlayTransition: Transition = {
  duration: DURATION.fast,
  ease: EASE_STANDARD,
};

export const exitTransition: Transition = {
  duration: DURATION.exit,
  ease: EASE_STANDARD,
};

export const panelExit = (offsetY = 6) => ({
  opacity: 0,
  y: offsetY,
  scale: 0.985,
  transition: exitTransition,
});
