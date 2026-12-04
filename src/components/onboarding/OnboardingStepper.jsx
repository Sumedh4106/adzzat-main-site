import { motion, AnimatePresence } from "framer-motion";

const CheckIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={3}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4 text-white"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const getStepState = (stepIndex, currentStep) => {
  if (stepIndex + 1 < currentStep) return "completed";
  if (stepIndex + 1 === currentStep) return "current";
  return "upcoming";
};

const DesktopStepper = ({ steps, currentStep }) => (
  <div className="hidden md:flex items-start w-full">
    {steps.map((step, index) => {
      const state = getStepState(index, currentStep);
      const isLast = index === steps.length - 1;

      return (
        <div key={index} className="flex items-start flex-1">
          {/* Connector line before circle (skip for first step) */}
          {index > 0 && (
            <div
              className={`h-0.5 flex-1 mt-[18px] transition-colors duration-300 ${
                state === "upcoming" ? "bg-gray-300" : "bg-green-500"
              }`}
            />
          )}

          {/* Circle + Label group */}
          <div className="flex flex-col items-center shrink-0">
            <div className="relative flex items-center justify-center">
              <AnimatePresence mode="wait">
                {state === "completed" && (
                  <motion.div
                    key="completed"
                    initial={{ scale: 0 }}
                    animate={{ scale: [0, 1.2, 1.0] }}
                    transition={{ duration: 0.4, times: [0, 0.6, 1] }}
                    className="w-9 h-9 rounded-full bg-green-500 flex items-center justify-center"
                  >
                    <CheckIcon />
                  </motion.div>
                )}

                {state === "current" && (
                  <motion.div
                    key="current"
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="relative flex items-center justify-center"
                  >
                    {/* Pulsing ring */}
                    <motion.div
                      className="absolute w-11 h-11 rounded-full border-2 border-[#3b4f80]"
                      animate={{ scale: [1, 1.3, 1], opacity: [0.6, 0, 0.6] }}
                      transition={{
                        duration: 2,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                    />
                    <div className="w-9 h-9 rounded-full bg-[#3b4f80] flex items-center justify-center text-white text-sm font-semibold">
                      {index + 1}
                    </div>
                  </motion.div>
                )}

                {state === "upcoming" && (
                  <motion.div
                    key="upcoming"
                    className="w-9 h-9 rounded-full border-2 border-gray-300 flex items-center justify-center text-gray-400 text-sm font-semibold bg-white"
                  >
                    {index + 1}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Label */}
            <span
              className={`mt-2 text-xs font-medium text-center leading-tight whitespace-nowrap ${
                state === "completed"
                  ? "text-green-600"
                  : state === "current"
                    ? "text-[#3b4f80] font-semibold"
                    : "text-gray-400"
              }`}
            >
              {step.label}
            </span>
          </div>

          {/* Connector line after circle (skip for last step) */}
          {!isLast && (
            <div
              className={`h-0.5 flex-1 mt-[18px] transition-colors duration-300 ${
                state === "completed" ? "bg-green-500" : "bg-gray-300"
              }`}
            />
          )}
        </div>
      );
    })}
  </div>
);

const MobileStepper = ({ steps, currentStep, totalSteps }) => (
  <div className="flex md:hidden flex-col items-center gap-3">
    {/* Dot indicators */}
    <div className="flex items-center gap-2">
      {steps.map((_, index) => {
        const state = getStepState(index, currentStep);
        return (
          <motion.div
            key={index}
            animate={{
              width: state === "current" ? 24 : 8,
              backgroundColor:
                state === "completed"
                  ? "#22c55e"
                  : state === "current"
                    ? "#3b4f80"
                    : "#d1d5db",
            }}
            transition={{ duration: 0.3 }}
            className="h-2 rounded-full"
          />
        );
      })}
    </div>

    {/* Step X of Y */}
    <p className="text-sm text-gray-500 font-medium">
      Step {currentStep} of {totalSteps}
    </p>
  </div>
);

const OnboardingStepper = ({ steps, currentStep, totalSteps }) => {
  return (
    <div className="w-full px-4 py-3">
      <DesktopStepper steps={steps} currentStep={currentStep} />
      <MobileStepper
        steps={steps}
        currentStep={currentStep}
        totalSteps={totalSteps}
      />

      {/* Step info text */}
      <div className="flex items-center justify-between mt-3 md:mt-4">
        <span className="text-sm text-gray-500 hidden md:inline">
          Step {currentStep} of {totalSteps}
        </span>
        <span className="text-sm text-gray-400 mx-auto md:mx-0">
          Less than 2 minutes
        </span>
      </div>
    </div>
  );
};

export default OnboardingStepper;
