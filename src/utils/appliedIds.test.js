import { describe, it, expect, beforeEach } from 'vitest';
import {
    APPLIED_IDS_KEY,
    loadAppliedIds,
    saveAppliedIds,
    addAppliedId,
} from './appliedIds';

describe('appliedIds util', () => {
    beforeEach(() => {
        sessionStorage.clear();
    });

    describe('loadAppliedIds', () => {
        it('returns an empty Set when nothing is stored', () => {
            expect(loadAppliedIds()).toBeInstanceOf(Set);
            expect(loadAppliedIds().size).toBe(0);
        });

        it('returns a Set of strings parsed from sessionStorage', () => {
            sessionStorage.setItem(APPLIED_IDS_KEY, JSON.stringify([1, '2', 3]));
            const ids = loadAppliedIds();
            expect(ids.has('1')).toBe(true);
            expect(ids.has('2')).toBe(true);
            expect(ids.has('3')).toBe(true);
            expect(ids.size).toBe(3);
        });

        it('returns an empty Set when storage is corrupt', () => {
            sessionStorage.setItem(APPLIED_IDS_KEY, '{not json');
            expect(loadAppliedIds().size).toBe(0);
        });

        it('returns an empty Set when the stored value is not an array', () => {
            sessionStorage.setItem(APPLIED_IDS_KEY, JSON.stringify({ foo: 'bar' }));
            expect(loadAppliedIds().size).toBe(0);
        });
    });

    describe('saveAppliedIds', () => {
        it('persists a Set as a JSON array of strings', () => {
            saveAppliedIds(new Set(['42', 7]));
            const stored = JSON.parse(sessionStorage.getItem(APPLIED_IDS_KEY));
            expect(stored).toEqual(expect.arrayContaining(['42', '7']));
            expect(stored).toHaveLength(2);
        });

        it('accepts any iterable', () => {
            saveAppliedIds([10, 20, '20']);
            const stored = JSON.parse(sessionStorage.getItem(APPLIED_IDS_KEY));
            // deduped + normalized to strings
            expect(new Set(stored)).toEqual(new Set(['10', '20']));
        });

        it('clears storage when given an empty iterable', () => {
            sessionStorage.setItem(APPLIED_IDS_KEY, JSON.stringify(['1']));
            saveAppliedIds([]);
            expect(sessionStorage.getItem(APPLIED_IDS_KEY)).toBe(JSON.stringify([]));
        });
    });

    describe('addAppliedId', () => {
        it('adds a new id and returns the updated Set', () => {
            const updated = addAppliedId(42);
            expect(updated.has('42')).toBe(true);
            expect(loadAppliedIds().has('42')).toBe(true);
        });

        it('is idempotent', () => {
            addAppliedId('7');
            addAppliedId(7);
            expect(loadAppliedIds().size).toBe(1);
        });

        it('ignores empty/nullish jobIds', () => {
            addAppliedId('');
            addAppliedId(null);
            addAppliedId(undefined);
            expect(loadAppliedIds().size).toBe(0);
        });
    });
});
