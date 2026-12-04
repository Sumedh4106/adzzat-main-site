/* Icons for the forum's Hot / New / Top sort buttons.
 *
 * Same outlines as Heroicons' FireIcon, SparklesIcon and
 * ArrowTrendingUpIcon (24×24, 1.5 stroke), split into separate paths so
 * each part can move on its own. Each icon plays a short animation when
 * `playing` is set (see `.sort-icon-*` in index.css):
 *   Hot  – the flame flares and flickers ("enrages") for a moment
 *   New  – the three stars twinkle one after another
 *   Top  – the trend line draws itself, then the arrowhead
 * The parent remounts the icon (new `key`) on each click so the animation
 * replays from the start; nothing plays on first render.
 */

const svgProps = {
  xmlns: 'http://www.w3.org/2000/svg',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: 'false',
};

export function HotIcon({ playing = false, className = '' }) {
  return (
    <svg {...svgProps} className={`sort-icon-hot overflow-visible ${playing ? 'is-playing' : ''} ${className}`}>
      <g className="flame">
        <path d="M15.362 5.214A8.252 8.252 0 0 1 12 21 8.25 8.25 0 0 1 6.038 7.047 8.287 8.287 0 0 0 9 9.601a8.983 8.983 0 0 1 3.361-6.867 8.21 8.21 0 0 0 3 2.48Z" />
        <path className="flame-core" d="M12 18a3.75 3.75 0 0 0 .495-7.468 5.99 5.99 0 0 0-1.925 3.547 5.975 5.975 0 0 1-2.133-1.001A3.75 3.75 0 0 0 12 18Z" />
      </g>
    </svg>
  );
}

export function NewIcon({ playing = false, className = '' }) {
  return (
    <svg {...svgProps} className={`sort-icon-new overflow-visible ${playing ? 'is-playing' : ''} ${className}`}>
      {/* big star */}
      <path className="star star-1" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z" />
      {/* top-right star */}
      <path className="star star-2" d="M18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z" />
      {/* bottom-right star */}
      <path className="star star-3" d="M16.894 20.567 16.5 21.75l-.394-1.183a2.25 2.25 0 0 0-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 0 0 1.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 0 0 1.423 1.423l1.183.394-1.183.394a2.25 2.25 0 0 0-1.423 1.423Z" />
    </svg>
  );
}

export function TopIcon({ playing = false, className = '' }) {
  return (
    <svg {...svgProps} className={`sort-icon-top overflow-visible ${playing ? 'is-playing' : ''} ${className}`}>
      {/* trend line, left to right */}
      <path className="trend" pathLength="1" d="M2.25 18 9 11.25l4.306 4.306a11.95 11.95 0 0 1 5.814-5.518l2.74-1.22" />
      {/* arrowhead at the line's end */}
      <path className="head" pathLength="1" d="M15.92 6.537l5.94 2.281-2.28 5.941" />
    </svg>
  );
}
