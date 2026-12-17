import type { Transition } from "framer-motion";

export const EASE_STANDARD: [number, number, number, number] = [0.4, 0, 0.2, 1];
export const EASE_OUT_SOFT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const DURATION = {
  fast: 0.15,
  base: 0.22,
  slow: 0.26,
  exit: 0.15,
} as const;

export const SPRING_POP: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 34,
  mass: 0.7,
};

export const SPRING_MODAL: Transition = {
  type: "spring",
  stiffness: 460,
  damping: 34,
  mass: 0.76,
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
  scale: 0.98,
  transition: exitTransition,
});
