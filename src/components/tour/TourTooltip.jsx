import { motion } from 'framer-motion';

export default function TourTooltip({
  continuous,
  index,
  step,
  backProps,
  primaryProps,
  skipProps,
  closeProps,
  tooltipProps,
  size,
}) {
  const isFirst = index === 0;
  const isLast = index === size - 1;

  return (
    <motion.div
      {...tooltipProps}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="bg-brand-navy text-white rounded-xl shadow-2xl max-w-xs w-full p-5 relative"
    >
      {/* Close button */}
      <button
        {...closeProps}
        className="absolute top-3 right-3 text-white/60 hover:text-white transition cursor-pointer"
        aria-label="Close tour"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      {/* Content */}
      {step.title && (
        <h3 className="text-base font-semibold mb-1.5 pr-6">{step.title}</h3>
      )}
      <p className="text-sm text-white/80 leading-relaxed">{step.content}</p>

      {/* Footer */}
      <div className="flex items-center justify-between mt-4">
        <span className="text-xs text-white/50">{index + 1} of {size}</span>
        <div className="flex items-center gap-2">
          {!isLast && (
            <button
              {...skipProps}
              className="text-xs text-white/50 hover:text-white/80 transition cursor-pointer"
            >
              Skip tour
            </button>
          )}
          {!isFirst && (
            <button
              {...backProps}
              className="px-3 py-1.5 text-xs font-medium bg-white/10 hover:bg-white/20 rounded-lg transition cursor-pointer"
            >
              Back
            </button>
          )}
          {continuous && (
            <button
              {...primaryProps}
              className="px-3 py-1.5 text-xs font-medium bg-white text-brand-navy rounded-lg hover:bg-white/90 transition cursor-pointer"
            >
              {isLast ? 'Finish' : 'Next'}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
