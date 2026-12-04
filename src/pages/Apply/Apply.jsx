import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router';
import { useAppAuth } from '../../context/AuthContext';
import { track } from '../../lib/analytics';
import { EVENTS, APPLY_STEPS } from '../../lib/analytics-events';
import { useToast } from '@/components/ui/toast';
import { submitApplication, getMyApplications } from '../../api/applications';
import { addAppliedId } from '../../utils/appliedIds';
import { getPublicJob } from '../../api/jobs';
import { extractLatestWorkAuth } from '../../utils/workAuthReuse';
import { mapProfileLocationToWorkAuth } from '../../utils/profileLocationPrefill';
import { getProfile, getWorkAuthProfile, getAvailabilityProfile } from '../../api/adzzat';
import { updateProfile, syncOnboarding } from '../../api/adzzat';
import useJobApplication from './hooks/useJobApplication';
import useResumeParse from '../../hooks/useResumeParse';
import { mapParsedToOnboarding, getAutoFilledFields } from '../../utils/resumeAutoFill';
import OnboardingStepper from '../../components/onboarding/OnboardingStepper';
import AnimatedStep from '../../components/onboarding/AnimatedStep';
import OnboardingAboutStep from './steps/OnboardingAboutStep';
import OnboardingResumeStep from './steps/OnboardingResumeStep';
import WorkAuthorizationStep from './steps/WorkAuthorizationStep';
import AvailabilityStep from './steps/AvailabilityStep';
import VerificationStep from './steps/VerificationStep';
import TestStep from './steps/TestStep';
import AgreementStep from './steps/AgreementStep';
import { nextApplyGate, submitLabelForGate } from './applyGates';
import { submitVerification, getMyVerification } from '../../api/verification';

export default function Apply() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { getToken, user, isNewUser, isComplete, completeOnboarding } = useAppAuth();
  const toast = useToast();
  // submittedRef prevents the apply_abandoned cleanup from firing when
  // the unmount is caused by a successful submission redirect. Without
  // this guard the funnel would show every submitted application as
  // also-abandoned, ruining the funnel rate.
  const submittedRef = useRef(false);
  // applyStartedRef ensures apply_started fires exactly once per mount
  // (StrictMode double-invokes effects in dev — without the ref we'd
  // double-count starts).
  const applyStartedRef = useRef(false);
  // mountedAtRef captures the mount time so apply_abandoned can record
  // ms_in_flow without keeping it in state (which would cause re-renders).
  const mountedAtRef = useRef(Date.now());
  const lastStepIndexRef = useRef(1);
  const [sourceUrl, setSourceUrl] = useState(() => location.state?.sourceUrl || '');
  // Fallback title/company used when the user arrived via a deep link
  // or post-signup redirect and location.state is empty. Populated from
  // the public job fetch below.
  const [fallbackTitle, setFallbackTitle] = useState(() => location.state?.jobTitle || '');
  const [fallbackCompany, setFallbackCompany] = useState(() => location.state?.company || '');
  // Internal Adzzat jobs skip the external sourceUrl redirect and land on
  // the thank-you route instead. Seeded from navigation state, then
  // reconciled against the fetched job (server is the source of truth —
  // state can be stale if the admin flipped the flag mid-session).
  const [isInternal, setIsInternal] = useState(() => Boolean(location.state?.isInternal));
  // Verification-required jobs insert an identity-verification gate
  // before the final application submit. Seeded from navigation state,
  // reconciled against the fetched job (server wins).
  const [verificationRequired, setVerificationRequired] = useState(() => Boolean(location.state?.verificationRequired));
  // null = unknown (not yet fetched), otherwise /api/v1/user/verification response.
  const [verificationStatus, setVerificationStatus] = useState(null);
  const [showVerification, setShowVerification] = useState(false);
  // Jobs with an attached assessment insert a test gate before the final
  // submit — same pattern as the verification gate. The sanitized
  // question set (no correct answers — the server strips them) is seeded
  // from navigation state and reconciled against the fetched job.
  const [jobTest, setJobTest] = useState(() => location.state?.test || null);
  const [showTest, setShowTest] = useState(false);
  // Answers live in a ref so the verification gate (which may run after
  // the test) reads the latest value without re-render coupling.
  const testAnswersRef = useRef(null);
  // Signed-agreement gate (NDA / contract) — shown after the assessment.
  // Seeded from navigation state, reconciled against the fetched job; the
  // signature lives in a ref like the test answers.
  const [jobAgreement, setJobAgreement] = useState(() => location.state?.agreement || null);
  const [showAgreement, setShowAgreement] = useState(false);
  const agreementSignatureRef = useRef(null);

  const isSafeHttpUrl = useCallback((value) => {
    if (!value || typeof value !== 'string') return false;
    try {
      const u = new URL(value);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, []);

  // If user hasn't completed onboarding, redirect to full onboarding first
  // The job ID is saved so they can come back after
  const [needsOnboarding] = useState(() => !!(isNewUser || !isComplete));
  const [redirected, setRedirected] = useState(false);

  useEffect(() => {
    if (needsOnboarding && !redirected) {
      setRedirected(true);
      sessionStorage.setItem('pending_apply_job', jobId);
      navigate('/onboarding', { replace: true });
    }
  }, [needsOnboarding, redirected, jobId, navigate]);

  // If the user arrived via a deep link, page refresh, or post-signup
  // redirect (pending_apply_job), location.state is null — which means
  // sourceUrl, jobTitle, and company are all empty. Fetch the public job
  // once so we can (a) still redirect externally on submit and (b) send
  // a populated jobTitle/company to the backend instead of empty strings
  // that would later render as 'Untitled Role' in the Applications tab.
  useEffect(() => {
    // Keep fetching until verificationRequired is known from either
    // navigation state or the server — the flag gates an extra submit
    // step, so guessing wrong is worse than one extra fetch.
    if (isSafeHttpUrl(sourceUrl) && fallbackTitle && fallbackCompany
      && typeof location.state?.verificationRequired === 'boolean'
      // `test` and `agreement` must be explicitly present in navigation
      // state (even as null) to skip the fetch — the assessment and
      // agreement gates depend on them.
      && location.state?.test !== undefined
      && location.state?.agreement !== undefined) return;
    let cancelled = false;
    (async () => {
      try {
        const job = await getPublicJob(jobId);
        if (cancelled) return;
        const candidate = job?.sourceUrl || '';
        if (isSafeHttpUrl(candidate)) setSourceUrl(candidate);
        if (!fallbackTitle && job?.title) setFallbackTitle(job.title);
        if (!fallbackCompany && job?.company) setFallbackCompany(job.company);
        // Trust the server over location.state for isInternal — the admin
        // may have flipped the flag between card click and submit.
        if (typeof job?.isInternal === 'boolean') setIsInternal(job.isInternal);
        if (typeof job?.verificationRequired === 'boolean') setVerificationRequired(job.verificationRequired);
        // Server wins for the assessment too — an admin may have added
        // or removed the test between card click and apply.
        setJobTest(job?.test || null);
        setJobAgreement(job?.agreement || null);
      } catch (err) {
        // Non-fatal: fall back to whatever location.state seeded. We log so
        // a misrouted post-submit flow (e.g. an internal job that now looks
        // external because the fetch 401'd) is visible in devtools/Sentry
        // instead of silently hiding.
        console.warn('[Apply] failed to fetch public job, using navigation state', err);
      }
    })();
    return () => { cancelled = true; };
  }, [jobId, sourceUrl, fallbackTitle, fallbackCompany, isSafeHttpUrl, location.state?.verificationRequired, location.state?.test, location.state?.agreement]);

  const {
    currentStep, stepDirection, totalSteps, getStepType,
    onboarding, workAuth, workAuthPrefillSource,
    hasPersistedWorkAuth, workAuthUpdatedAt,
    availability, hasPersistedAvailability, availabilityUpdatedAt,
    errors,
    submitting, setSubmitting,
    updateOnboarding, updateWorkAuth, applyReusedWorkAuth,
    applyPersistedWorkAuth, applyPersistedAvailability,
    updateAvailability,
    updateScheduleDay, toggleDayAvailability,
    validateAvailability,
    nextStep, prevStep, getPayload, getOnboardingPayload,
  } = useJobApplication({ needsOnboarding, userName: user?.name });

  // editingWorkAuth flips the work-auth step from condensed
  // review-and-sign back to the full form so users with a persistent
  // profile can update their address / DOB before signing. Reset on
  // navigation away from step (handled implicitly by component
  // remount from currentStep change).
  const [editingWorkAuth, setEditingWorkAuth] = useState(false);
  // Same condensed pattern for availability — once the user has saved
  // hours/timezone/schedule on their profile, render a read-only
  // summary instead of the full form. They can still tap "Edit
  // details" to make a one-off change for this application.
  const [editingAvailability, setEditingAvailability] = useState(false);

  // ── Analytics: apply_started fires once per mount; apply_step_viewed
  // fires whenever currentStep changes; apply_abandoned fires on unmount
  // unless submittedRef has been flipped (set just before navigate-away
  // in handleSubmit). The combination gives us a clean funnel + a clear
  // drop-off step.
  useEffect(() => {
    if (applyStartedRef.current) return;
    applyStartedRef.current = true;
    track(EVENTS.APPLY_STARTED, {
      job_id: jobId,
      is_internal: isInternal,
      source: location.state?.source || 'direct',
    });
  }, [jobId, isInternal, location.state?.source]);

  useEffect(() => {
    const stepName = getStepType(currentStep);
    lastStepIndexRef.current = currentStep;
    track(EVENTS.APPLY_STEP_VIEWED, {
      job_id: jobId,
      step_name: stepName,
      step_index: currentStep,
    });
  }, [currentStep, jobId, getStepType]);

  useEffect(() => {
    return () => {
      if (submittedRef.current) return;
      track(EVENTS.APPLY_ABANDONED, {
        job_id: jobId,
        last_step_index: lastStepIndexRef.current,
        ms_in_flow: Date.now() - mountedAtRef.current,
      });
    };
    // jobId is stable for the page lifetime — this effect runs cleanup
    // on unmount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Prefill work authorization from the most specific source available:
  //   1. **Persistent work-auth profile** (NEW) — the canonical source.
  //      When present, the work-auth step renders the condensed
  //      review-and-sign flow instead of the full form.
  //   2. The user's most recent application (legacy fallback).
  //   3. profile.location (resume parser fallback for first-time
  //      applicants whose persistent profile is empty).
  // Signature + legal acknowledgments are always reset (compliance).
  const reuseAppliedRef = useRef(false);
  useEffect(() => {
    if (needsOnboarding || reuseAppliedRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        if (!token) return;

        // Availability profile loads in parallel with work-auth so we
        // don't add a serial RTT to the Apply mount. When persisted, the
        // availability step renders a condensed read-only summary.
        getAvailabilityProfile(token).then((avail) => {
          if (cancelled) return;
          const hasAvailability = avail?.profile && typeof avail.profile === 'object' && Object.keys(avail.profile).length > 0;
          if (hasAvailability) {
            applyPersistedAvailability(avail.profile, avail.updatedAt || null);
          }
        }).catch(() => {});

        // Source 1 (preferred): persistent work-auth profile.
        try {
          const wa = await getWorkAuthProfile(token);
          if (cancelled) return;
          const hasProfile = wa?.profile && typeof wa.profile === 'object' && Object.keys(wa.profile).length > 0;
          // Fire one event per Apply mount so we can measure the
          // condensed-mode hit rate. The job_id ties it to the apply
          // funnel for cohort filtering.
          track(EVENTS.WORK_AUTH_PROFILE_LOADED, {
            job_id: jobId,
            had_profile: hasProfile,
          });
          if (hasProfile) {
            reuseAppliedRef.current = true;
            applyPersistedWorkAuth(wa.profile, wa.updatedAt || null);
            return;
          }
        } catch {
          // Profile fetch failed — fall through to legacy sources.
          // Best-effort: the user can still fill the full form.
        }

        // Source 2: prior application.
        const apps = await getMyApplications(token);
        if (cancelled) return;
        const fromApps = extractLatestWorkAuth(apps);
        if (fromApps) {
          reuseAppliedRef.current = true;
          applyReusedWorkAuth(fromApps, 'application');
          return;
        }

        // Source 3: profile.location (populated by resume parser).
        const profile = await getProfile(token);
        if (cancelled) return;
        const fromProfile = mapProfileLocationToWorkAuth(profile?.location);
        if (fromProfile) {
          reuseAppliedRef.current = true;
          applyReusedWorkAuth(fromProfile, 'profile');
        }
      } catch {
        // Silent fail — prefill is a best-effort enhancement.
      }
    })();
    return () => { cancelled = true; };
  }, [needsOnboarding, getToken, jobId, applyReusedWorkAuth, applyPersistedWorkAuth, applyPersistedAvailability]);

  const { parsedData, isParsing, parseError, hasUploaded, uploadAndParse } = useResumeParse(getToken);

  // Track which fields were auto-filled (dismissed when user edits)
  const [autoFilledFields, setAutoFilledFields] = useState(new Set());

  // Keep a ref to onboarding to avoid stale closure in the parsedData effect
  const onboardingRef = useRef(onboarding);
  useEffect(() => { onboardingRef.current = onboarding; }, [onboarding]);

  // Apply parsed data when it arrives
  useEffect(() => {
    if (!parsedData) return;

    const currentOnboarding = onboardingRef.current;
    const filled = getAutoFilledFields(parsedData, currentOnboarding);
    if (filled.size === 0) return;

    const updated = mapParsedToOnboarding(parsedData, currentOnboarding);
    // Apply each auto-filled field individually via updateOnboarding
    for (const field of filled) {
      if (updated[field] !== undefined && updated[field] !== currentOnboarding[field]) {
        updateOnboarding(field, updated[field]);
      }
    }
    // Also apply phoneCountryCode if phone was filled
    if (filled.has('phoneNumber') && updated.phoneCountryCode !== currentOnboarding.phoneCountryCode) {
      updateOnboarding('phoneCountryCode', updated.phoneCountryCode);
    }

    setAutoFilledFields(filled);
  }, [parsedData, updateOnboarding]);

  // Clear auto-fill badge when user edits a field
  const handleUpdateOnboarding = useCallback((field, value) => {
    updateOnboarding(field, value);
    setAutoFilledFields((prev) => {
      if (!prev.has(field)) return prev;
      const next = new Set(prev);
      next.delete(field);
      return next;
    });
  }, [updateOnboarding]);

  const stepLabels = needsOnboarding
    ? [{ label: 'Resume & Links' }, { label: 'About You' }, { label: 'Work Authorization' }, { label: 'Availability' }]
    : [{ label: 'Work Authorization' }, { label: 'Availability' }];

  // When the job requires verification, check whether the user already
  // has a submission on file so we don't show the step twice.
  useEffect(() => {
    if (!verificationRequired || needsOnboarding) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        const status = await getMyVerification(token);
        if (!cancelled) setVerificationStatus(status);
      } catch {
        // Non-fatal: treat as not submitted; the server gate (409) is
        // the source of truth on submit.
        if (!cancelled) setVerificationStatus({ submitted: false });
      }
    })();
    return () => { cancelled = true; };
  }, [verificationRequired, needsOnboarding, getToken]);

  const hasTest = Array.isArray(jobTest?.questions) && jobTest.questions.length > 0;
  const hasAgreement = Boolean(jobAgreement?.contentMd);

  // Gate ladder (test → agreement → verification → submit) lives in
  // applyGates.js; every handler below asks it what comes next.
  const gateState = () => ({
    hasTest,
    hasTestAnswers: Boolean(testAnswersRef.current),
    hasAgreement,
    hasSignature: Boolean(agreementSignatureRef.current),
    verificationRequired,
    verificationSubmitted: Boolean(verificationStatus?.submitted),
  });
  const advanceToNextGate = async () => {
    const gate = nextApplyGate(gateState());
    // One assessment attempt — the server keeps the first submission.
    if (gate === 'test') { setShowTest(true); return; }
    if (gate === 'agreement') { setShowAgreement(true); return; }
    // Identity packet goes in before the application itself.
    if (gate === 'verification') { setShowVerification(true); return; }
    await submitApplicationFlow();
  };

  const handleSubmit = async () => {
    if (!validateAvailability()) return;
    await advanceToNextGate();
  };

  // TestStep hands back the cleaned answers; stash them and continue to
  // whichever gate (verification) or submit comes next.
  const handleTestContinue = async (answers) => {
    testAnswersRef.current = answers;
    setShowTest(false);
    track(EVENTS.APPLY_STEP_COMPLETED, { job_id: jobId, step_name: 'test' });
    await advanceToNextGate();
  };

  // AgreementStep hands back the typed signature; stash it and continue
  // to verification or submit.
  const handleAgreementContinue = async (signature) => {
    agreementSignatureRef.current = signature;
    setShowAgreement(false);
    track(EVENTS.APPLY_STEP_COMPLETED, { job_id: jobId, step_name: 'agreement' });
    await advanceToNextGate();
  };

  // Called by VerificationStep with validated fields + files: upload the
  // packet, then continue straight into the application submit.
  const handleVerificationSubmit = async (fields, files) => {
    setSubmitting(true);
    try {
      const token = await getToken();
      await submitVerification(token, jobId, fields, files);
      setVerificationStatus((prev) => ({ ...(prev || {}), submitted: true, status: 'pending' }));
      track(EVENTS.APPLY_STEP_COMPLETED, { job_id: jobId, step_name: 'verification' });
      toast.success('Verification documents submitted for review.');
      setShowVerification(false);
    } catch (err) {
      const data = err.response?.data;
      const msg = Array.isArray(data?.details) ? data.details.join(' ') : (data?.error || 'Verification submission failed. Please try again.');
      toast.error(msg);
      setSubmitting(false);
      return;
    }
    await submitApplicationFlow();
  };

  const submitApplicationFlow = async () => {
    setSubmitting(true);
    try {
      const token = await getToken();

      // If onboarding was included, save profile first
      if (needsOnboarding) {
        const ob = getOnboardingPayload();

        // Skip re-upload if resume was already uploaded during the parse step
        if (ob.resumeFile && !hasUploaded) {
          const { uploadResume } = await import('../../api/adzzat');
          await uploadResume(token, ob.resumeFile);
        }

        await updateProfile(token, {
          displayName: ob.displayName,
          designation: ob.designation,
          phoneNumber: ob.phoneNumber,
          linkedinUrl: ob.linkedinUrl,
          noLinkedin: ob.noLinkedin,
          githubUrl: ob.githubUrl,
          educationList: [],
          experienceList: [],
          skills: [],
        });

        await syncOnboarding(token, {
          onboardingStatus: { step1: true, step2: true, step3: true, step4: true, isComplete: true },
          designation: ob.designation,
          educationList: [],
          experienceList: [],
          skills: [],
        }).catch(() => {});

        completeOnboarding();
        track(EVENTS.ONBOARDING_COMPLETED, {
          job_id: jobId,
          ms_total_from_signup: Date.now() - mountedAtRef.current,
        });
      }

      // Submit the job application
      const appPayload = {
        ...getPayload(),
        jobTitle: location.state?.jobTitle || fallbackTitle || '',
        company: location.state?.company || fallbackCompany || '',
        // Answers only — the score is computed server-side and never
        // echoed back to the applicant.
        ...(testAnswersRef.current ? { testResponses: { answers: testAnswersRef.current } } : {}),
        // Typed signature only — the signed text + timestamp are
        // snapshotted server-side from the job's current agreement.
        ...(agreementSignatureRef.current ? { agreementAcceptance: agreementSignatureRef.current } : {}),
      };
      const submitResult = await submitApplication(token, jobId, appPayload);
      addAppliedId(jobId);
      // Mark submitted BEFORE the navigate-away so the unmount cleanup
      // doesn't fire apply_abandoned for a successful submission.
      submittedRef.current = true;
      track(EVENTS.APPLY_SUBMITTED, {
        job_id: jobId,
        is_internal: isInternal,
        included_onboarding: needsOnboarding,
        ms_total: Date.now() - mountedAtRef.current,
      });
      toast.success('Application submitted successfully!');
      // The server accepts applications with an unfinished profile (it
      // reports the gaps instead of rejecting), so nudge rather than
      // block — the applicant has already done the work at this point.
      if (submitResult?.profileIncomplete) {
        toast.info('Tip: complete your profile to strengthen this application.');
      }

      // Internal Adzzat jobs stay inside the app — no external redirect,
      // land on a thank-you page with job context for the copy.
      if (isInternal) {
        navigate(`/apply/${jobId}/thanks`, {
          replace: true,
          state: {
            jobTitle: appPayload.jobTitle,
            company: appPayload.company,
          },
        });
        return;
      }

      const redirectTo = location.state?.sourceUrl || sourceUrl || '';
      if (isSafeHttpUrl(redirectTo)) {
        track(EVENTS.APPLY_REDIRECTED_EXTERNAL, {
          job_id: jobId,
          // Domain only — the full URL can carry company-internal query
          // params we don't want in analytics.
          target_host: (() => {
            try { return new URL(redirectTo).host; } catch { return ''; }
          })(),
        });
        // Open the external job posting in a new tab so the user keeps
        // Adzzat open in the original tab. noopener,noreferrer prevents
        // the new tab from accessing window.opener and hides our origin
        // from the destination. Note: with noopener set, window.open
        // returns null even on success — we cannot detect a blocked
        // popup via the return value, so we always route the current
        // tab forward and trust the new tab to have opened.
        window.open(redirectTo, '_blank', 'noopener,noreferrer');
      }
      navigate('/explore', { replace: true });
    } catch (err) {
      void err;
      // Server-side verification gate: the job requires an identity
      // packet we don't have yet (e.g. the flag flipped mid-session).
      if (err.response?.status === 409 && err.response?.data?.error === 'verification_required') {
        setVerificationRequired(true);
        setVerificationStatus({ submitted: false });
        setShowVerification(true);
        toast.info('This role requires identity verification — one more step.');
        return;
      }
      // Server-side test gate: the job requires an assessment we don't
      // have answers for (e.g. the admin added it mid-session). Refetch
      // the job so the questions are current, then show the gate.
      if (err.response?.status === 400 && err.response?.data?.error === 'test_required') {
        try {
          const job = await getPublicJob(jobId);
          setJobTest(job?.test || null);
          setJobAgreement(job?.agreement || null);
        } catch { /* keep whatever we had */ }
        testAnswersRef.current = null;
        setShowTest(true);
        toast.info('This role includes a short assessment — one more step.');
        return;
      }
      // Server-side agreement gate: the job requires a signed agreement
      // we don't have (e.g. the admin added it mid-session). Refetch so
      // the document is current, then show the gate.
      if (err.response?.status === 400 && err.response?.data?.error === 'agreement_required') {
        try {
          const job = await getPublicJob(jobId);
          setJobTest(job?.test || null);
          setJobAgreement(job?.agreement || null);
        } catch { /* keep whatever we had */ }
        agreementSignatureRef.current = null;
        setShowAgreement(true);
        toast.info('This role requires signing an agreement — one more step.');
        return;
      }
      const msg = err.response?.data?.error || 'Failed to submit. Please try again.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const stepType = getStepType(currentStep);

  return (
    <div className="min-h-screen bg-gray-50 flex justify-center py-6 md:py-10 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden relative">

        {/* Header */}
        <div className="flex items-center justify-between px-6 md:px-8 py-5 border-b border-gray-100">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/explore')}>
            <img src="/adzzat-logo-full.png" alt="Adzzat Logo" className="object-contain h-8" />
          </div>
          <div className="flex items-center gap-3">
            {needsOnboarding && (
              <span className="hidden sm:inline text-xs text-brand-navy font-medium bg-brand-navy/5 px-3 py-1.5 rounded-full border border-brand-navy/10">
                Profile setup + Job application
              </span>
            )}
            <button
              onClick={() => navigate('/explore')}
              className="w-8 h-8 flex items-center justify-center bg-gray-100 hover:bg-gray-200 text-gray-500 rounded-md transition cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        </div>

        {/* Stepper (hidden on the verification / test / agreement gate screens) */}
        {!showVerification && !showTest && !showAgreement && (
          <div className="px-4 pt-6">
            <OnboardingStepper steps={stepLabels} currentStep={currentStep} totalSteps={totalSteps} />
          </div>
        )}

        {/* Assessment gate — shown between the wizard and the final
            submit for jobs with an attached test. */}
        {showTest && (
          <div className="px-6 md:px-8 py-6 min-h-[500px]">
            <TestStep
              jobId={jobId}
              questions={jobTest?.questions || []}
              referenceDoc={jobTest?.referenceDoc || null}
              initialAnswers={testAnswersRef.current}
              submitting={submitting}
              onContinue={handleTestContinue}
              onBack={() => setShowTest(false)}
            />
          </div>
        )}

        {/* Signed-agreement gate — shown after the assessment (if any)
            for jobs that require an NDA / contract signature. */}
        {showAgreement && (
          <div className="px-6 md:px-8 py-6 min-h-[500px]">
            <AgreementStep
              agreement={jobAgreement}
              defaultName={workAuth.signatureName || user?.name || ''}
              initialSignature={agreementSignatureRef.current}
              submitting={submitting}
              onContinue={handleAgreementContinue}
              onBack={() => setShowAgreement(false)}
            />
          </div>
        )}

        {/* Verification gate — shown between the wizard and the final
            application submit for verification-required jobs. */}
        {showVerification && (
          <div className="px-6 md:px-8 py-6 min-h-[500px]">
            <VerificationStep
              initialValues={{
                legalFirstName: user?.name?.split(' ')[0] || '',
                legalLastName: user?.name?.split(' ').slice(1).join(' ') || '',
                dateOfBirth: workAuth.dob || '',
                country: workAuth.country || '',
                state: workAuth.state || '',
                city: workAuth.city || '',
                postalCode: workAuth.postalCode || '',
              }}
              submitting={submitting}
              onSubmit={handleVerificationSubmit}
              onBack={() => setShowVerification(false)}
            />
          </div>
        )}

        {/* Content */}
        {!showVerification && !showTest && !showAgreement && (
        <div className="px-6 md:px-8 py-6 min-h-[500px]">
          {errors._global && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-lg text-sm font-medium">{errors._global}</div>
          )}

          <AnimatedStep direction={stepDirection} stepKey={currentStep}>
            {stepType === 'resume' && (
              <OnboardingResumeStep
                form={onboarding}
                updateForm={handleUpdateOnboarding}
                errors={errors}
                onUploadAndParse={uploadAndParse}
                isParsing={isParsing}
                parseError={parseError}
                autoFilledFields={autoFilledFields}
              />
            )}
            {stepType === 'about' && (
              <OnboardingAboutStep
                form={onboarding}
                updateForm={handleUpdateOnboarding}
                errors={errors}
                userEmail={user?.email}
                autoFilledFields={autoFilledFields}
              />
            )}
            {stepType === 'workAuth' && (
              <WorkAuthorizationStep
                workAuth={workAuth}
                updateWorkAuth={updateWorkAuth}
                errors={errors}
                prefillSource={workAuthPrefillSource}
                // Condensed-mode props: when the user has a saved
                // persistent profile AND hasn't clicked "Edit details",
                // render a review-and-sign card instead of the full
                // form. workAuthUpdatedAt powers the stale-data nudge
                // when older than 6 months.
                mode={hasPersistedWorkAuth && !editingWorkAuth ? 'condensed' : 'full'}
                profileUpdatedAt={workAuthUpdatedAt}
                onEditDetails={() => setEditingWorkAuth(true)}
              />
            )}
            {stepType === 'availability' && (
              <AvailabilityStep
                availability={availability}
                updateAvailability={updateAvailability}
                updateScheduleDay={updateScheduleDay}
                toggleDayAvailability={toggleDayAvailability}
                errors={errors}
                mode={hasPersistedAvailability && !editingAvailability ? 'condensed' : 'full'}
                profileUpdatedAt={availabilityUpdatedAt}
                onEditDetails={() => setEditingAvailability(true)}
              />
            )}
          </AnimatedStep>
        </div>
        )}

        {/* Footer Navigation (verification / test screens render their own) */}
        {!showVerification && !showTest && !showAgreement && (
        <div className="px-6 md:px-8 py-5 border-t border-gray-100 flex justify-between items-center">
          <button
            type="button"
            onClick={currentStep === 1 ? () => navigate('/explore') : prevStep}
            className="px-5 py-2.5 text-sm font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition cursor-pointer"
          >
            Back
          </button>

          {currentStep < totalSteps ? (
            <button
              type="button"
              onClick={() => {
                const stepName = getStepType(currentStep);
                const stepIndexAtClick = currentStep;
                const advanced = nextStep();
                if (advanced) {
                  track(EVENTS.APPLY_STEP_COMPLETED, {
                    job_id: jobId,
                    step_name: stepName,
                    step_index: stepIndexAtClick,
                  });
                } else {
                  // nextStep() returned false → validation blocked the
                  // user. Capture which fields the validator complained
                  // about (the `errors` object holds them).
                  track(EVENTS.APPLY_STEP_VALIDATION_FAILED, {
                    job_id: jobId,
                    step_name: stepName,
                    step_index: stepIndexAtClick,
                    fields_invalid: Object.keys(errors || {}).length,
                  });
                }
              }}
              className="px-6 py-2.5 text-sm font-bold text-white bg-brand-navy hover:bg-brand-navy-light rounded-lg transition shadow-sm cursor-pointer"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="px-8 py-2.5 text-sm font-bold text-white bg-brand-navy hover:bg-brand-navy-light rounded-lg transition shadow-sm cursor-pointer disabled:opacity-60"
            >
              {/* Label the action by the next gate: the click may start the
                  assessment or open the agreement rather than submit. */}
              {submitting ? 'Submitting...' : submitLabelForGate(nextApplyGate(gateState()))}
            </button>
          )}
        </div>
        )}
      </div>
    </div>
  );
}
