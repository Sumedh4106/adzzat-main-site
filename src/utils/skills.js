export function dedupeSkillsPreservingOrder(skills) {
    const seen = new Set();
    const out = [];
    for (const raw of skills) {
        const t = String(raw ?? '').trim();
        if (!t) continue;
        const key = t.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(t);
    }
    return out;
}

export function skillExistsElsewhere(skills, excludeIndex, candidate) {
    const t = String(candidate ?? '').trim().toLowerCase();
    if (!t) return false;
    return skills.some((s, j) => j !== excludeIndex && String(s ?? '').trim().toLowerCase() === t);
}

export function hasDuplicateSkills(skills) {
    const seen = new Set();
    for (const s of skills) {
        const t = String(s ?? '').trim().toLowerCase();
        if (!t) continue;
        if (seen.has(t)) return true;
        seen.add(t);
    }
    return false;
}

export function skillSelectOptionsForRow(SKILLS_OPTIONS, skills, rowIndex) {
    const current = String(skills[rowIndex] ?? '').trim().toLowerCase();
    const taken = new Set();
    skills.forEach((s, j) => {
        if (j === rowIndex) return;
        const t = String(s ?? '').trim().toLowerCase();
        if (t) taken.add(t);
    });
    return SKILLS_OPTIONS.filter((opt) => {
        if (opt === 'Other') return true;
        const ol = opt.toLowerCase();
        if (ol === current) return true;
        return !taken.has(ol);
    });
}
