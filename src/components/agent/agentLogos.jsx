import { OpenAiLogo } from '@phosphor-icons/react';

// Small marks for the assistants Adzzat can be connected to, drawn for 14px
// tiles. They identify the tools the setup steps are for.

const CLAUDE_RAYS = [0, 31, 58, 92, 121, 149, 182, 208, 241, 268, 302, 330];

export function ClaudeMark(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <g stroke="#D97757" strokeLinecap="round" strokeWidth="2.3">
        {CLAUDE_RAYS.map((deg, i) => {
          const len = i % 3 === 0 ? 10.5 : i % 3 === 1 ? 8.6 : 9.6;
          const r = (deg * Math.PI) / 180;
          return (
            <line
              key={deg}
              x1={12 + Math.cos(r) * 2}
              y1={12 + Math.sin(r) * 2}
              x2={12 + Math.cos(r) * len}
              y2={12 + Math.sin(r) * len}
            />
          );
        })}
      </g>
    </svg>
  );
}

export function CursorMark(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M12 2 21 7 12 12 3 7Z" fill="#5b5f6b" />
      <path d="M3 7 12 12V22L3 17Z" fill="#26282f" />
      <path d="M21 7V17L12 22V12Z" fill="#0f1014" />
      <path d="M12 12 21 7 12 22Z" fill="#e8e9ee" opacity="0.9" />
    </svg>
  );
}

export function OpenAiMark(props) {
  return <OpenAiLogo weight="bold" color="#0f1014" aria-hidden="true" {...props} />;
}

export function VsCodeMark(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path
        fill="#0a7ad1"
        d="M23.15 2.587 18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.942-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352zm-5.146 14.861L10.826 12l7.178-5.448v10.896z"
      />
    </svg>
  );
}

export function TerminalMark(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#0f1014" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="m5 7 5 5-5 5" />
      <path d="M13 17h6" />
    </svg>
  );
}
