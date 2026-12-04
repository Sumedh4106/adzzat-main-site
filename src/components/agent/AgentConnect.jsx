import { useRef, useState } from 'react';
import { ArrowRightIcon, CheckIcon, Square2StackIcon } from '@heroicons/react/24/outline';
import Dialog from '@/components/ui/dialog';
import { AGENTS, agentSnippet } from './agentConfig';

function LogoTile({ agent, className = '', style }) {
  const Mark = agent.Mark;
  return (
    <span
      className={`grid h-[26px] w-[26px] place-items-center rounded-[7px] border border-line bg-white shadow-[0_1px_2px_rgba(22,30,54,0.08)] ${className}`}
      style={style}
    >
      <Mark className="h-[14px] w-[14px]" />
    </span>
  );
}

function CopyButton({ text, disabled }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked: the text can still be selected by hand.
    }
  };
  const Icon = copied ? CheckIcon : Square2StackIcon;
  return (
    <button
      type="button"
      onClick={copy}
      disabled={disabled}
      className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-text-2 transition-colors hover:bg-white hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

function ConnectDialog({ open, onClose }) {
  const [active, setActive] = useState(AGENTS[0].id);
  const agent = AGENTS.find((a) => a.id === active) || AGENTS[0];
  const { ready, text } = agentSnippet(agent);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="max-w-lg"
      title="Connect Adzzat to your agent"
      description="Search AI training roles from the assistant you already work in."
    >
      <div className="mt-5 max-h-[68vh] overflow-y-auto">
        <div role="tablist" aria-label="Choose your agent" className="grid grid-cols-5 gap-1 rounded-xl border border-line bg-canvas p-1">
          {AGENTS.map((a) => {
            const on = a.id === active;
            return (
              <button
                key={a.id}
                type="button"
                role="tab"
                id={`agent-tab-${a.id}`}
                aria-selected={on}
                aria-controls="agent-panel"
                onClick={() => setActive(a.id)}
                className={`flex flex-col items-center gap-1.5 rounded-lg px-1 py-2 text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-navy ${
                  on ? 'bg-white text-ink shadow-[0_1px_3px_rgba(22,30,54,0.12)]' : 'text-text-2 hover:text-ink'
                }`}
              >
                <LogoTile agent={a} />
                {a.name}
              </button>
            );
          })}
        </div>

        <div id="agent-panel" role="tabpanel" aria-labelledby={`agent-tab-${agent.id}`} className="mt-5">
          <ol className="space-y-2">
            {agent.steps.map((s, i) => (
              <li key={s} className="flex gap-3 text-sm text-ink-soft">
                <span className="w-4 shrink-0 text-right font-medium tabular-nums text-text-3">{i + 1}.</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>

          <div className="mt-4 overflow-hidden rounded-xl border border-line bg-canvas">
            <div className="flex items-center justify-between border-b border-line py-1 pl-3.5 pr-1">
              <span className="text-xs font-medium text-text-3">{agent.lang}</span>
              <CopyButton text={text} disabled={!ready} />
            </div>
            <pre className={`overflow-x-auto px-3.5 py-3 font-mono text-[12.5px] leading-relaxed ${ready ? 'text-ink' : 'text-text-3'}`}>
              <code>{text}</code>
            </pre>
          </div>

          {!ready && (
            <p className="mt-3 text-xs leading-relaxed text-text-3">
              Agent access opens soon. The server address to copy will appear here.
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="h-9 rounded-lg border border-line px-4 text-sm font-medium text-ink transition-colors hover:bg-canvas cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
        >
          Close
        </button>
      </div>
    </Dialog>
  );
}

/**
 * "Connect Adzzat to your agent": a full-width strip with the agents' marks
 * and a quiet "Connect" that opens the setup steps. Front-end only. On hover
 * the stacked marks fan out a little. `size="sm"` matches a 44px search field.
 */
export default function AgentConnect({ size = 'md', className = '' }) {
  const small = size === 'sm';
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  // Hand focus back to the bar once the dialog is gone (keyboard users).
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`group flex ${small ? 'h-11 rounded-lg px-4' : 'h-[60px] rounded-xl px-5 sm:px-6'} w-full items-center justify-between gap-4 border border-line bg-white text-left transition-[border-color,box-shadow] duration-200 hover:border-line-2 hover:shadow-[0_6px_20px_-14px_rgba(22,30,54,0.35)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy ${className}`}
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className={`truncate font-semibold tracking-[-0.01em] text-ink ${small ? 'text-sm' : 'text-[15px] sm:text-base'}`}>Connect Adzzat to your agent</span>
          <span aria-hidden="true" className="hidden shrink-0 items-center sm:flex">
            {AGENTS.map((a, i) => (
              <LogoTile
                key={a.id}
                agent={a}
                className={`transition-transform duration-300 ease-out group-hover:[transform:translateX(calc(var(--i)*3px))] ${i ? '-ml-[9px]' : ''}`}
                style={{ zIndex: AGENTS.length - i, '--i': i }}
              />
            ))}
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-text-2 transition-colors group-hover:text-ink">
          Connect
          <ArrowRightIcon aria-hidden="true" className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </span>
      </button>
      <ConnectDialog open={open} onClose={close} />
    </>
  );
}
