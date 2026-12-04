import { useEffect, useState } from 'react';
import { GraduationCap, Flask, Cube, SlidersHorizontal, Check, Plus, X } from '@phosphor-icons/react';

/**
 * "About you" questionnaire shown beside the sign-in card in the auth modal.
 *
 * Optional and low-friction: pick what describes you, how much experience
 * you have and which data labs you've worked with, or tick "no experience
 * yet". Answers are kept in localStorage under STORAGE_KEY so they survive
 * the OAuth redirect and a later page can pick them up.
 *
 * NOTE: nothing here is sent to the backend yet. To save it to the user's
 * profile, read STORAGE_KEY after sign-in (or POST it from here) once the
 * API has fields for it.
 */
export const STORAGE_KEY = 'adzzat_signup_profile';

const ROLES = [
  { id: 'domain_expert', title: 'Domain Expert', desc: 'Specialist in a field', Icon: GraduationCap },
  { id: 'researcher', title: 'Researcher', desc: 'AI / ML research & evals', Icon: Flask },
  { id: 'rl_env_builder', title: 'RL Environment Builder', desc: 'Envs, tasks & rewards', Icon: Cube },
  { id: 'pre_post_training', title: 'Pre / Post-training', desc: 'SFT, RLHF, fine-tuning', Icon: SlidersHorizontal },
];

const YEARS = ['< 1 yr', '1–3 yrs', '3–5 yrs', '5+ yrs'];

// Kept to one row of chips so the modal fits a laptop screen without scrolling.
const SUGGESTED_LABS = ['Scale AI', 'Surge AI', 'Mercor', 'Turing', 'Outlier', 'Invisible'];

const EMPTY = { roles: [], years: '', labs: [], noExperience: false };

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw);
    return {
      roles: Array.isArray(parsed.roles) ? parsed.roles : [],
      years: typeof parsed.years === 'string' ? parsed.years : '',
      labs: Array.isArray(parsed.labs) ? parsed.labs : [],
      noExperience: parsed.noExperience === true,
    };
  } catch {
    return EMPTY;
  }
}

export default function SignupQuestionnaire() {
  const [answers, setAnswers] = useState(loadSaved);
  const [labDraft, setLabDraft] = useState('');
  const { roles, years, labs, noExperience } = answers;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
    } catch {
      /* storage full / disabled — answers just won't persist */
    }
  }, [answers]);

  const update = (patch) => setAnswers((a) => ({ ...a, ...patch }));

  const toggleRole = (id) =>
    update({ roles: roles.includes(id) ? roles.filter((r) => r !== id) : [...roles, id] });

  const addLab = (name) => {
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean) return;
    if (!labs.some((l) => l.toLowerCase() === clean.toLowerCase())) update({ labs: [...labs, clean] });
    setLabDraft('');
  };

  const removeLab = (name) => update({ labs: labs.filter((l) => l !== name) });

  const onLabKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addLab(labDraft);
    } else if (e.key === 'Backspace' && !labDraft && labs.length) {
      removeLab(labs[labs.length - 1]);
    }
  };

  const suggestions = SUGGESTED_LABS.filter((s) => !labs.some((l) => l.toLowerCase() === s.toLowerCase()));

  return (
    <div className="w-full h-full bg-white/95 backdrop-blur-2xl border border-gray-200 rounded-4xl p-7 sm:px-9 sm:py-9 shadow-[0_10px_40px_rgba(0,0,0,0.08)] relative overflow-hidden">
      <div className="absolute top-0 inset-x-0 h-px bg-linear-to-r from-transparent via-blue-400 to-transparent opacity-50" />
      <div className="absolute -top-48 -inset-x-24 w-[200%] h-48 bg-blue-400/10 blur-3xl rounded-full pointer-events-none" />

      <div className="relative">
        <p className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.18em] text-text-2">
          <span className="h-px w-6 bg-match" aria-hidden="true" />
          About you
        </p>
        <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-gray-900">What best describes you?</h2>
        <p className="mt-1.5 text-sm text-gray-500">Optional — helps us match you to the right roles.</p>

        {/* ── Role ── */}
        <fieldset className="mt-5">
          <legend className="sr-only">Your focus (select all that apply)</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {ROLES.map((role) => {
              const { id, title, desc, Icon } = role;
              const on = roles.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  aria-label={`${title}: ${desc}`}
                  onClick={() => toggleRole(id)}
                  className={`group relative flex items-start gap-3 text-left rounded-2xl border px-3.5 py-2.5 transition-colors cursor-pointer ${
                    on ? 'border-brand-navy bg-navy-tint' : 'border-gray-200 bg-white hover:border-line-2 hover:bg-gray-50'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      on ? 'bg-brand-navy text-white' : 'bg-navy-tint text-brand-navy'
                    }`}
                  >
                    <Icon size={17} weight="regular" />
                  </span>
                  <span className="min-w-0 pr-3">
                    <span className="block text-sm font-semibold text-gray-900 leading-snug">{title}</span>
                    <span className="mt-0.5 block text-xs text-gray-500 leading-snug">{desc}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`absolute top-2.5 right-2.5 flex h-4 w-4 items-center justify-center rounded-full transition-all ${
                      on ? 'bg-brand-navy text-white scale-100 opacity-100' : 'scale-75 opacity-0'
                    }`}
                  >
                    <Check size={10} weight="bold" />
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-gray-400">Select all that apply.</p>
        </fieldset>

        <div className="my-5 h-px bg-gray-200" />

        {/* ── Experience ── */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h3 className="text-sm font-semibold text-gray-900 whitespace-nowrap">Your experience</h3>
          <label className="flex items-center gap-2 cursor-pointer group">
            <input
              type="checkbox"
              checked={noExperience}
              onChange={(e) => update({ noExperience: e.target.checked })}
              className="w-3.5 h-3.5 rounded border-gray-300 accent-brand-navy cursor-pointer"
            />
            <span className="text-xs font-medium text-gray-600 group-hover:text-gray-900 transition-colors">
              I don&apos;t have experience yet
            </span>
          </label>
        </div>

        <div
          className={`transition-opacity duration-300 ${noExperience ? 'opacity-40 pointer-events-none select-none' : ''}`}
          aria-disabled={noExperience}
        >
          <div className="mt-3 grid grid-cols-4 gap-1 rounded-xl bg-gray-100 p-1" role="radiogroup" aria-label="Years of experience">
            {YEARS.map((y) => {
              const on = years === y;
              return (
                <button
                  key={y}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={noExperience ? -1 : 0}
                  onClick={() => update({ years: on ? '' : y })}
                  className={`h-9 rounded-lg text-xs sm:text-[13px] font-semibold transition-all cursor-pointer ${
                    on ? 'bg-white text-brand-navy shadow-sm' : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {y}
                </button>
              );
            })}
          </div>

          <label htmlFor="signup-labs" className="mt-4 block text-sm font-semibold text-gray-900">
            Data labs you&apos;ve worked with
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 min-h-11 w-full bg-gray-50 rounded-xl border border-gray-200 px-2.5 py-1.5 transition-all focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/50 focus-within:border-blue-500/50">
            {labs.map((l) => (
              <span key={l} className="inline-flex items-center gap-1 rounded-full bg-navy-tint pl-2.5 pr-1 py-1 text-xs font-semibold text-brand-navy">
                {l}
                <button
                  type="button"
                  onClick={() => removeLab(l)}
                  tabIndex={noExperience ? -1 : 0}
                  aria-label={`Remove ${l}`}
                  className="flex h-4 w-4 items-center justify-center rounded-full hover:bg-brand-navy/10 cursor-pointer"
                >
                  <X size={10} weight="bold" />
                </button>
              </span>
            ))}
            <input
              id="signup-labs"
              type="text"
              value={labDraft}
              tabIndex={noExperience ? -1 : 0}
              onChange={(e) => setLabDraft(e.target.value)}
              onKeyDown={onLabKeyDown}
              onBlur={() => addLab(labDraft)}
              placeholder={labs.length ? 'Add another…' : 'Type a lab and press Enter'}
              className="flex-1 min-w-[140px] bg-transparent px-1.5 py-1 text-sm font-medium text-gray-900 placeholder-gray-400 outline-none"
            />
          </div>

          {suggestions.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  tabIndex={noExperience ? -1 : 0}
                  onClick={() => addLab(s)}
                  className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-600 hover:border-line-2 hover:text-gray-900 transition-colors cursor-pointer"
                >
                  <Plus size={10} weight="bold" />
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
