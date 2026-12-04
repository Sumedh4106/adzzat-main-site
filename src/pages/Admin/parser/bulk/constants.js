// Shared constants for the bulk parser triage view. Kept in their own
// module so the toolbar, table, and shortlist exporter can reach them
// without circular imports.

export const DOMAINS = [
    { value: '', label: 'All domains' },
    { value: 'coding', label: 'Coding & Technical' },
    { value: 'finance', label: 'Finance & Economics' },
    { value: 'healthcare', label: 'Healthcare & Medicine' },
    { value: 'legal', label: 'Legal' },
    { value: 'media', label: 'Audio/Video & Media' },
];

// Mirrors AdminRanker.jsx so admins see the same colour for the same
// domain across both views — important for fast pattern-recognition.
export const DOMAIN_COLORS = {
    coding: '#3B82F6',
    finance: '#10B981',
    healthcare: '#EF4444',
    legal: '#8B5CF6',
    media: '#F59E0B',
};

export const STATUS = {
    QUEUED: 'queued',
    RUNNING: 'running',
    DONE: 'done',
    ERROR: 'error',
};

// Per-call $ estimate for the cost preview. Kept inline (not a separate
// config file) because this is the only place that uses these. Tweak when
// LLM pricing changes.
export const COST_PER_CALL_USD = {
    regex: 0,
    rich: 0.01,
    both: 0.01,
};

export const CONCURRENCY = 3;

export const SORT_OPTIONS = [
    { value: 'score-desc', label: 'Score · highest first' },
    { value: 'score-asc', label: 'Score · lowest first' },
    { value: 'skill-match-desc', label: 'Skill match · most first' },
    { value: 'cgpa-desc', label: 'CGPA · highest first' },
    { value: 'years-desc', label: 'Experience · most first' },
    { value: 'name-asc', label: 'Name · A→Z' },
    { value: 'file-asc', label: 'File name · A→Z' },
];
