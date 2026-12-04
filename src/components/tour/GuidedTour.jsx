import { useMemo } from 'react';
import { Joyride, STATUS, ACTIONS } from 'react-joyride';
import tourSteps from './tourSteps';
import TourTooltip from './TourTooltip';
import { useTour } from '../../context/TourContext';

export default function GuidedTour({ showTaskCards = true }) {
  const { tourActive, runId, dismissTour } = useTour();

  const steps = useMemo(() => {
    const filtered = showTaskCards
      ? tourSteps
      : tourSteps.filter((s) => s.target !== '[data-tour="task-cards"]');
    // Defensive: ensure every step has disableBeacon so no "dot" appears
    // anywhere even if a step was authored without it.
    return filtered.map((s) => ({ ...s, disableBeacon: true }));
  }, [showTaskCards]);

  const handleCallback = (data) => {
    const { status, action } = data;
    if (
      status === STATUS.FINISHED ||
      status === STATUS.SKIPPED ||
      action === ACTIONS.CLOSE
    ) {
      dismissTour();
    }
  };

  if (!tourActive) return null;

  return (
    <Joyride
      // key={runId} forces a fresh Joyride instance on every startTour
      // call, so stepIndex resets to 0 and the tour can be replayed.
      key={runId}
      steps={steps}
      run={tourActive}
      continuous
      showSkipButton
      scrollToFirstStep
      spotlightClicks
      disableBeacon
      disableOverlayClose
      tooltipComponent={TourTooltip}
      callback={handleCallback}
      styles={{
        options: {
          zIndex: 10000,
        },
        overlay: {
          backgroundColor: 'rgba(0, 0, 0, 0.4)',
        },
      }}
      floaterProps={{
        disableAnimation: true,
      }}
    />
  );
}
