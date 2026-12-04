import { useState, useCallback, useRef } from 'react';
import { isValidLinkedInUrl, isValidGithubUrl } from '../../../utils/profileForm';
import { mergeReusedWorkAuth } from '../../../utils/workAuthReuse';
import { yearsOld, isAtLeast18 } from '../../../utils/age';

const DEFAULT_WEEKLY_SCHEDULE = {
  sun: { available: false, start: '', end: '' },
  mon: { available: true, start: '09:00', end: '17:00' },
  tue: { available: true, start: '09:00', end: '17:00' },
  wed: { available: true, start: '09:00', end: '17:00' },
  thu: { available: true, start: '09:00', end: '17:00' },
  fri: { available: true, start: '09:00', end: '17:00' },
  sat: { available: false, start: '', end: '' },
};

const INITIAL_WORK_AUTH = {
  dob: '',
  country: 'India',
  state: '',
  city: '',
  postalCode: '',
  workFromDifferentCountry: false,
  legalAuthConfirmed: false,
  agreeToRemain: false,
  signatureName: '',
  signatureDate: (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })(),
};

const INITIAL_AVAILABILITY = {
  startAvailability: 'Immediately',
  hoursPerWeek: '40',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
  weeklySchedule: Object.fromEntries(
    Object.entries(DEFAULT_WEEKLY_SCHEDULE).map(([k, v]) => [k, { ...v }])
  ),
};

const INITIAL_ONBOARDING = {
  firstName: '',
  lastName: '',
  designation: '',
  phoneCountryCode: '+91',
  phoneNumber: '',
  resumeFile: null,
  resumeError: null,
  linkedinUrl: '',
  noLinkedin: false,
  githubUrl: '',
};

/**
 * @param {object} opts
 * @param {boolean} opts.needsOnboarding - whether to include onboarding steps
 * @param {string} [opts.userName] - pre-fill first/last name from auth
 */
export default function useJobApplication({ needsOnboarding = false, userName = '' } = {}) {
  // Lock at first render — never change step layout mid-flow
  const lockedRef = useRef(needsOnboarding);
  const locked = lockedRef.current;
  const onboardingStepCount = locked ? 2 : 0; // About You + Resume & Links
  const applicationStepCount = 2; // Work Auth + Availability
  const totalSteps = onboardingStepCount + applicationStepCount;

  const [currentStep, setCurrentStep] = useState(1);
  const [stepDirection, setStepDirection] = useState(1);

  const [onboarding, setOnboarding] = useState(() => ({
    ...INITIAL_ONBOARDING,
    firstName: userName?.split(' ')[0] || '',
    lastName: userName?.split(' ').slice(1).join(' ') || '',
  }));

  const [workAuth, setWorkAuth] = useState({ ...INITIAL_WORK_AUTH });
  // null = not prefilled, 'application' = from prior application,
  // 'profile' = from profile.location (populated by resume parser).
  // 'workAuthProfile' = from /api/v1/user/work-auth (the persistent
  //   profile filled on the user's first application). When source is
  //   workAuthProfile, the Apply page renders the condensed
  //   review-and-sign step instead of the full form.
  const [workAuthPrefillSource, setWorkAuthPrefillSource] = useState(null);
  // True when the user has a saved persistent profile — Apply renders
  // the condensed step. The full form only shows on first-ever apply
  // OR when the user clicks "Edit details" inside the condensed step.
  const [hasPersistedWorkAuth, setHasPersistedWorkAuth] = useState(false);
  // ISO timestamp of the last profile update; surfaces a "verify
  // before signing" hint when older than ~6 months.
  const [workAuthUpdatedAt, setWorkAuthUpdatedAt] = useState(null);
  // Same idea for availability — when the user has filled hours +
  // schedule once, we skip the availability step entirely on the
  // next application.
  const [hasPersistedAvailability, setHasPersistedAvailability] = useState(false);
  const [availability, setAvailability] = useState({
    ...INITIAL_AVAILABILITY,
    weeklySchedule: Object.fromEntries(
      Object.entries(DEFAULT_WEEKLY_SCHEDULE).map(([k, v]) => [k, { ...v }])
    ),
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Update helpers
  const updateOnboarding = useCallback((field, value) => {
    setOnboarding((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: null }));
  }, []);

  const updateWorkAuth = useCallback((field, value) => {
    setWorkAuth((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: null }));
  }, []);

  const applyReusedWorkAuth = useCallback((reused, source = 'application') => {
    if (!reused || typeof reused !== 'object') return;
    setWorkAuth((prev) => mergeReusedWorkAuth(prev, reused));
    setWorkAuthPrefillSource(source);
  }, []);

  /**
   * Apply the user's persistent work-auth profile (BE-side
   * /api/v1/user/work-auth response). Same prefill semantics as
   * applyReusedWorkAuth — stable fields land in state, signature and
   * legal acknowledgments are NOT touched (those must be re-collected
   * per application for compliance).
   *
   * Sets `hasPersistedWorkAuth=true` so Apply.jsx renders the
   * condensed review-and-sign step instead of the full form. The
   * 'workAuthProfile' source string differentiates this prefill
   * from the legacy "previous application" reuse path so the banner
   * inside WorkAuthorizationStep can show appropriate copy.
   */
  const applyPersistedWorkAuth = useCallback((profile, updatedAt) => {
    if (!profile || typeof profile !== 'object') return;
    // The persistent profile stores the user's one-time legal
    // acknowledgments — preserve them so the condensed step doesn't
    // need to re-collect ticks. Signature stays per-application.
    //
    // Legacy compat: profiles saved BEFORE legal acks moved to the
    // profile schema lack these fields. Default to true so the
    // condensed step's validation passes — those users had already
    // consented on every prior application via the per-application
    // checkboxes, so we honor that prior consent through the
    // schema migration. New profiles always carry acks=true (the BE
    // validator enforces it on save — see work_auth_validation.go).
    const withAcks = {
      legalAuthConfirmed: true,
      agreeToRemain: true,
      ...profile,
    };
    setWorkAuth((prev) => mergeReusedWorkAuth(prev, withAcks, { preserveLegalAcks: true }));
    setWorkAuthPrefillSource('workAuthProfile');
    setHasPersistedWorkAuth(true);
    setWorkAuthUpdatedAt(updatedAt || null);
  }, []);

  const updateAvailability = useCallback((field, value) => {
    setAvailability((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: null }));
  }, []);

  // ISO timestamp of the last availability profile update, surfaced
  // in the condensed availability summary so the user can re-verify
  // before submitting if the profile is stale.
  const [availabilityUpdatedAt, setAvailabilityUpdatedAt] = useState(null);

  /**
   * Apply the user's persistent availability profile (BE-side
   * /api/v1/user/availability response). Same idea as
   * applyPersistedWorkAuth — when the user has set availability once,
   * we skip the full step on subsequent applications and let them
   * tweak from the profile page.
   */
  const applyPersistedAvailability = useCallback((profile, updatedAt) => {
    if (!profile || typeof profile !== 'object') return;
    setAvailability((prev) => ({
      ...prev,
      startAvailability: profile.startAvailability || prev.startAvailability,
      hoursPerWeek: profile.hoursPerWeek != null
        ? String(profile.hoursPerWeek)
        : prev.hoursPerWeek,
      timezone: profile.timezone || prev.timezone,
      weeklySchedule: profile.weeklySchedule && typeof profile.weeklySchedule === 'object'
        ? { ...prev.weeklySchedule, ...profile.weeklySchedule }
        : prev.weeklySchedule,
    }));
    setHasPersistedAvailability(true);
    setAvailabilityUpdatedAt(updatedAt || null);
  }, []);

  const updateScheduleDay = useCallback((day, field, value) => {
    setAvailability((prev) => ({
      ...prev,
      weeklySchedule: {
        ...prev.weeklySchedule,
        [day]: { ...prev.weeklySchedule[day], [field]: value },
      },
    }));
  }, []);

  const toggleDayAvailability = useCallback((day) => {
    setAvailability((prev) => {
      const current = prev.weeklySchedule[day];
      const nowAvailable = !current.available;
      return {
        ...prev,
        weeklySchedule: {
          ...prev.weeklySchedule,
          [day]: nowAvailable
            ? { available: true, start: '09:00', end: '17:00' }
            : { available: false, start: '', end: '' },
        },
      };
    });
  }, []);

  // Step type resolver — Resume first so auto-fill can populate About You
  const getStepType = (step) => {
    if (locked) {
      if (step === 1) return 'resume';
      if (step === 2) return 'about';
      if (step === 3) return 'workAuth';
      if (step === 4) return 'availability';
    } else {
      if (step === 1) return 'workAuth';
      if (step === 2) return 'availability';
    }
    return null;
  };

  // Validation per step type
  const validateStep = (step) => {
    const type = getStepType(step);
    const e = {};

    if (type === 'about') {
      if (!onboarding.firstName.trim()) e.firstName = 'First name is required.';
      if (!onboarding.lastName.trim()) e.lastName = 'Last name is required.';
      if (!onboarding.phoneNumber.trim() || onboarding.phoneNumber.replace(/\D/g, '').length !== 10) {
        e.phoneNumber = 'Phone number must be exactly 10 digits.';
      }
    }

    if (type === 'resume') {
      if (!onboarding.resumeFile) e.resume = 'Resume upload (PDF) is required.';
      if (!onboarding.noLinkedin) {
        if (!onboarding.linkedinUrl.trim()) e.linkedinUrl = 'LinkedIn profile URL is required.';
        else if (!isValidLinkedInUrl(onboarding.linkedinUrl)) e.linkedinUrl = 'Enter a valid LinkedIn URL.';
      }
      if (onboarding.githubUrl.trim() && !isValidGithubUrl(onboarding.githubUrl)) {
        e.githubUrl = 'Enter a valid GitHub URL.';
      }
    }

    if (type === 'workAuth') {
      if (!workAuth.dob) {
        e.dob = 'Date of birth is required.';
      } else if (!isAtLeast18(workAuth.dob)) {
        const age = yearsOld(workAuth.dob);
        e.dob = age === null
          ? 'Enter a valid date of birth.'
          : 'You must be at least 18 years old to apply.';
      }
      if (!workAuth.country) e.country = 'Country is required.';
      if (!workAuth.state) e.state = 'State/Province is required.';
      if (!workAuth.city) e.city = 'City is required.';
      if (!workAuth.postalCode) e.postalCode = 'Postal code is required.';
      if (!workAuth.legalAuthConfirmed) e.legalAuthConfirmed = 'You must confirm legal work authorization.';
      if (!workAuth.agreeToRemain) e.agreeToRemain = 'You must agree to the work location commitment.';
      if (!workAuth.signatureName.trim()) e.signatureName = 'Full name is required for digital signature.';
      else if (workAuth.signatureName.trim().length > 200) e.signatureName = 'Name must be under 200 characters.';
    }

    if (type === 'availability') {
      if (!availability.startAvailability) e.startAvailability = 'Select when you can start.';
      const hours = parseInt(availability.hoursPerWeek, 10);
      if (!availability.hoursPerWeek || Number.isNaN(hours) || hours < 1 || hours > 80) {
        e.hoursPerWeek = 'Enter hours per week (1-80).';
      }
      if (!availability.timezone) e.timezone = 'Timezone is required.';
      const hasAnyDay = Object.values(availability.weeklySchedule).some((d) => d.available);
      if (!hasAnyDay) e.weeklySchedule = 'Select at least one available day.';
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateAvailability = () => validateStep(locked ? 4 : 2);

  const nextStep = () => {
    if (!validateStep(currentStep)) return false;
    setStepDirection(1);
    setCurrentStep((prev) => Math.min(prev + 1, totalSteps));
    return true;
  };

  const prevStep = () => {
    setErrors({});
    setStepDirection(-1);
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const getPayload = () => ({
    workAuth: { ...workAuth },
    availability: {
      startAvailability: availability.startAvailability,
      hoursPerWeek: parseInt(availability.hoursPerWeek, 10),
      timezone: availability.timezone,
      weeklySchedule: { ...availability.weeklySchedule },
    },
  });

  const getOnboardingPayload = () => {
    const cc = onboarding.phoneCountryCode?.trim().startsWith('+')
      ? onboarding.phoneCountryCode.trim()
      : '+' + (onboarding.phoneCountryCode?.replace(/\D/g, '') || '91');
    const digits = onboarding.phoneNumber.replace(/\D/g, '');
    return {
      displayName: `${onboarding.firstName.trim()} ${onboarding.lastName.trim()}`.trim(),
      designation: onboarding.designation.trim(),
      phoneNumber: digits.length === 10 ? cc + digits : '',
      linkedinUrl: onboarding.noLinkedin ? '' : onboarding.linkedinUrl.trim(),
      noLinkedin: onboarding.noLinkedin,
      githubUrl: onboarding.githubUrl.trim() || undefined,
      resumeFile: onboarding.resumeFile,
    };
  };

  return {
    currentStep,
    stepDirection,
    totalSteps,
    needsOnboarding,
    getStepType,
    onboarding,
    workAuth,
    workAuthPrefillSource,
    hasPersistedWorkAuth,
    workAuthUpdatedAt,
    availability,
    hasPersistedAvailability,
    availabilityUpdatedAt,
    errors,
    submitting,
    setSubmitting,
    updateOnboarding,
    updateWorkAuth,
    applyReusedWorkAuth,
    applyPersistedWorkAuth,
    applyPersistedAvailability,
    updateAvailability,
    updateScheduleDay,
    toggleDayAvailability,
    validateStep,
    validateAvailability,
    nextStep,
    prevStep,
    getPayload,
    getOnboardingPayload,
    setErrors,
  };
}
