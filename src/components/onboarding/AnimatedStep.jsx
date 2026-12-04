import { AnimatePresence, motion } from "framer-motion";

const EASE = [0.32, 0.72, 0, 1];

const stepVariants = {
  enter: (direction) => ({
    x: direction * 50,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
    transition: {
      x: { duration: 0.3, ease: EASE },
      opacity: { duration: 0.2, ease: EASE },
      staggerChildren: 0.06,
    },
  },
  exit: (direction) => ({
    x: direction * -50,
    opacity: 0,
  }),
};

const childVariants = {
  enter: {
    opacity: 0,
    y: 12,
  },
  center: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.25,
      ease: EASE,
    },
  },
};

export default function AnimatedStep({ children, direction, stepKey }) {
  return (
    <AnimatePresence mode="wait" custom={direction}>
      <motion.div
        key={stepKey}
        custom={direction}
        variants={stepVariants}
        initial="enter"
        animate="center"
        exit="exit"
      >
        {Array.isArray(children)
          ? children.map((child, i) => (
              <motion.div key={i} variants={childVariants}>
                {child}
              </motion.div>
            ))
          : <motion.div variants={childVariants}>{children}</motion.div>
        }
      </motion.div>
    </AnimatePresence>
  );
}
