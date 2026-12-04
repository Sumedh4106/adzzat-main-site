import { describe, it, expect } from 'vitest';
import { isValidEmail, validateResumeFile, MAX_RESUME_SIZE_BYTES } from './validation';

describe('isValidEmail', () => {
    it('accepts valid emails', () => {
        expect(isValidEmail('user@example.com')).toBe(true);
        expect(isValidEmail('user+tag@example.com')).toBe(true);
        expect(isValidEmail('user.name@example.co.uk')).toBe(true);
        expect(isValidEmail('a@b.io')).toBe(true);
    });

    it('rejects @ only', () => {
        expect(isValidEmail('@')).toBe(false);
    });

    it('rejects missing domain', () => {
        expect(isValidEmail('user@')).toBe(false);
    });

    it('rejects missing local part', () => {
        expect(isValidEmail('@example.com')).toBe(false);
    });

    it('rejects missing TLD dot', () => {
        expect(isValidEmail('user@domain')).toBe(false);
    });

    it('rejects single-char TLD', () => {
        expect(isValidEmail('user@domain.c')).toBe(false);
    });

    it('rejects empty and falsy values', () => {
        expect(isValidEmail('')).toBe(false);
        expect(isValidEmail(null)).toBe(false);
        expect(isValidEmail(undefined)).toBe(false);
    });

    it('rejects strings with spaces', () => {
        expect(isValidEmail('user @example.com')).toBe(false);
        expect(isValidEmail('user@ example.com')).toBe(false);
    });

    it('trims whitespace before validation', () => {
        expect(isValidEmail('  user@example.com  ')).toBe(true);
    });
});

describe('validateResumeFile', () => {
    const makeFile = (type, size) => ({ type, size, name: 'test.pdf' });

    it('accepts a valid PDF under size limit', () => {
        const result = validateResumeFile(makeFile('application/pdf', 1024));
        expect(result.valid).toBe(true);
        expect(result.error).toBeNull();
    });

    it('rejects null/undefined file', () => {
        expect(validateResumeFile(null).valid).toBe(false);
        expect(validateResumeFile(undefined).valid).toBe(false);
    });

    it('rejects non-PDF file types', () => {
        const result = validateResumeFile(makeFile('image/png', 1024));
        expect(result.valid).toBe(false);
        expect(result.error).toContain('PDF');
    });

    it('rejects Word documents', () => {
        const result = validateResumeFile(makeFile('application/vnd.openxmlformats-officedocument.wordprocessingml.document', 1024));
        expect(result.valid).toBe(false);
    });

    it('rejects files over 10 MB', () => {
        const result = validateResumeFile(makeFile('application/pdf', MAX_RESUME_SIZE_BYTES + 1));
        expect(result.valid).toBe(false);
        expect(result.error).toContain('10 MB');
    });

    it('accepts file exactly at 10 MB', () => {
        const result = validateResumeFile(makeFile('application/pdf', MAX_RESUME_SIZE_BYTES));
        expect(result.valid).toBe(true);
    });
});
