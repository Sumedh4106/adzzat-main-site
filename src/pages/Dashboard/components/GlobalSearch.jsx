import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { MagnifyingGlassIcon, ChatBubbleLeftRightIcon, ArrowRightIcon } from '@heroicons/react/24/outline';
import { listPublicJobs } from '../../../api/jobs';
import { searchForum } from '../../../api/forum';
import { CompanyMark } from '../../../components/platform/primitives';
import { getCompanyLogo } from '../../../lib/companyLogos';

const MIN_CHARS = 2;
const DEBOUNCE_MS = 300;

/**
 * Federated top-bar search. Searches real backend sources as the user types
 * (debounced) and shows grouped live results — Roles (GET /public/jobs?q) and
 * Discussions (GET /forum/search?q) — that navigate straight to the item.
 * It does NOT blind-redirect to /explore; the dropdown is the interaction.
 */
export default function GlobalSearch() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [threads, setThreads] = useState([]);
  // The query the current jobs/threads correspond to. `loading` is derived
  // from it so we never call setState synchronously inside the effect body.
  const [resultQuery, setResultQuery] = useState('');
  const [active, setActive] = useState(-1);
  const boxRef = useRef(null);

  const query = q.trim();
  const loading = query.length >= MIN_CHARS && resultQuery !== query;
  // Flat list lets arrow keys move across both groups.
  const items = [
    ...jobs.map((j) => ({ type: 'job', data: j })),
    ...threads.map((t) => ({ type: 'thread', data: t })),
  ];

  // Debounced federated fetch. Only runs for queries past the min length;
  // shorter queries just leave the (hidden) results in place.
  useEffect(() => {
    if (query.length < MIN_CHARS) return;
    let cancelled = false;
    const id = setTimeout(async () => {
      const [jobsRes, forumRes] = await Promise.allSettled([
        listPublicJobs({ q: query, limit: 5, audience: 'external' }),
        searchForum(query, { limit: 5 }),
      ]);
      if (cancelled) return;
      setJobs(jobsRes.status === 'fulfilled' ? (jobsRes.value?.jobs || []) : []);
      setThreads(forumRes.status === 'fulfilled' ? (forumRes.value?.threads || []) : []);
      setResultQuery(query);
      setActive(-1);
    }, DEBOUNCE_MS);
    return () => { cancelled = true; clearTimeout(id); };
  }, [query]);

  // Close on outside click.
  useEffect(() => {
    const onDown = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const go = (item) => {
    if (!item) return;
    setOpen(false);
    setQ('');
    if (item.type === 'job') navigate(`/jobs/${item.data.id}`);
    else navigate(`/community/t/${item.data.id}-${item.data.slug || 'thread'}`);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { setOpen(false); e.currentTarget.blur(); return; }
    if (!items.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % items.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i <= 0 ? items.length - 1 : i - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); go(items[active >= 0 ? active : 0]); }
  };

  const showPanel = open && query.length >= MIN_CHARS;
  const noResults = !loading && items.length === 0;
  // The listbox only exists once there are results — keep the combobox's
  // expanded/controls state in sync so it never references an absent node.
  const listboxOpen = showPanel && items.length > 0;

  return (
    <div ref={boxRef} className="relative hidden lg:block w-[280px]">
      <div className="flex items-center gap-2.5 h-[42px] px-3.5 rounded-xl bg-canvas border border-line text-text-2 focus-within:bg-white focus-within:border-navy-tint-2 transition">
        <MagnifyingGlassIcon className="w-[18px] h-[18px] shrink-0" />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search roles & discussions…"
          aria-label="Search roles and discussions"
          role="combobox"
          aria-expanded={listboxOpen}
          aria-controls={listboxOpen ? 'global-search-listbox' : undefined}
          aria-autocomplete="list"
          aria-activedescendant={listboxOpen && active >= 0 ? `gs-opt-${active}` : undefined}
          className="bg-transparent border-none outline-none w-full text-sm text-ink placeholder:text-text-3"
        />
      </div>

      {showPanel && (
        <div className="absolute top-[48px] left-0 right-0 z-50 rounded-2xl border border-line bg-white shadow-pop overflow-hidden max-h-[420px] overflow-y-auto">
          {loading && (
            <div className="flex items-center gap-2 px-4 py-3 text-sm text-text-3">
              <span className="w-4 h-4 border-2 border-brand-navy/30 border-t-brand-navy rounded-full animate-spin" /> Searching…
            </div>
          )}

          {!loading && noResults && (
            <div className="px-4 py-6 text-center">
              <p className="text-sm text-text-2">No results for “{query}”.</p>
              <p className="text-xs text-text-3 mt-0.5">Try a different keyword.</p>
            </div>
          )}

          {!loading && items.length > 0 && (
            <div role="listbox" id="global-search-listbox" aria-label="Search results">
              {jobs.length > 0 && (
                <Group label="Roles">
                  {jobs.map((j) => {
                    const idx = items.findIndex((it) => it.type === 'job' && it.data.id === j.id);
                    return (
                      <Row key={`j-${j.id}`} id={`gs-opt-${idx}`} selected={active === idx} onMouseEnter={() => setActive(idx)} onClick={() => go({ type: 'job', data: j })}>
                        <CompanyMark name={j.company} logoUrl={j.companyRef?.logoUrl || j.logoUrl || j.logo_url || getCompanyLogo(j.company)} size={32} radius={9} />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-ink truncate">{j.title}</div>
                          <div className="text-xs text-text-3 truncate">{j.company}{j.location ? ` · ${String(j.location).split('·')[0].trim()}` : ''}</div>
                        </div>
                      </Row>
                    );
                  })}
                </Group>
              )}

              {threads.length > 0 && (
                <Group label="Discussions">
                  {threads.map((t) => {
                    const idx = items.findIndex((it) => it.type === 'thread' && it.data.id === t.id);
                    return (
                      <Row key={`t-${t.id}`} id={`gs-opt-${idx}`} selected={active === idx} onMouseEnter={() => setActive(idx)} onClick={() => go({ type: 'thread', data: t })}>
                        <span className="w-8 h-8 rounded-lg bg-navy-tint text-brand-navy flex items-center justify-center shrink-0"><ChatBubbleLeftRightIcon className="w-4 h-4" /></span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-ink truncate">{t.title}</div>
                          <div className="text-xs text-text-3 truncate">{t.categorySlug ? `${t.categorySlug} · ` : ''}{t.replyCount || 0} {t.replyCount === 1 ? 'reply' : 'replies'}</div>
                        </div>
                      </Row>
                    );
                  })}
                </Group>
              )}
            </div>
          )}

          {!loading && jobs.length > 0 && (
            <button
              onClick={() => { setOpen(false); setQ(''); navigate('/explore'); }}
              className="w-full flex items-center justify-between px-4 py-2.5 border-t border-line text-xs font-semibold text-brand-navy hover:bg-canvas-2 transition cursor-pointer"
            >
              Browse all roles <ArrowRightIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Group({ label, children }) {
  return (
    <div role="group" aria-label={label} className="py-1.5">
      <div className="px-4 py-1 text-[10px] font-bold uppercase tracking-wider text-text-3" aria-hidden="true">{label}</div>
      {children}
    </div>
  );
}

function Row({ id, selected, onClick, onMouseEnter, children }) {
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      className={`w-full flex items-center gap-3 px-4 py-2 text-left transition cursor-pointer ${selected ? 'bg-canvas-2' : 'hover:bg-canvas-2'}`}
    >
      {children}
    </div>
  );
}
