import { useState, useRef, useEffect, useCallback } from 'react';
import { useAppAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router';
import { uploadResume, updateProfile, getProfile, syncOnboarding, updateWhatsappConsent } from '../../api/adzzat';
import useResumeParse from '../../hooks/useResumeParse';
import { mapParsedToOnboarding, getAutoFilledFields } from '../../utils/resumeAutoFill';
import AutoFillBadge from '../../components/ui/AutoFillBadge';
import { dedupeSkillsPreservingOrder, skillExistsElsewhere, hasDuplicateSkills, skillSelectOptionsForRow } from '../../utils/skills';
import {
    SKILLS_OPTIONS,
    isValidLinkedInUrl,
    isValidGithubUrl,
    parsePhoneForDisplay,
    buildFullPhoneFromForm,
    INDIAN_DEGREES,
    validateEducationCgpa,
    normalizeEducationForApi,
    normalizeExperienceForApi
} from '../../utils/profileForm';
import { recordJoinIntent, confirmJoin } from '../../api/referral';
import { validateResumeFile } from '../../utils/validation';
import OnboardingStepper from '../../components/onboarding/OnboardingStepper';
import AnimatedStep from '../../components/onboarding/AnimatedStep';
import Combobox from '@/components/ui/combobox';
import MonthPicker from '@/components/ui/month-picker';

const REQUIRED = <span className="text-red-500 ml-0.5">*</span>;

const STEP_LABELS = [
    { label: 'About You' },
    { label: 'Resume & Links' },
    { label: 'Education' },
    { label: 'Skills & Experience' },
    { label: 'Community' }
];

const STEP_MOTIVATION = [
    'This helps us create your expert profile.',
    'Profiles with resumes get 3x more recruiter views.',
    'Academic background unlocks senior consulting opportunities.',
    'Companies search by skills — the more you add, the more visible you are.',
    'Almost done! Connect with the community to complete your profile.'
];

const INPUT_CLASS = 'w-full text-sm p-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition placeholder-gray-400';
const INPUT_ERROR_CLASS = 'w-full text-sm p-3 bg-white border border-red-300 rounded-lg outline-none focus:ring-1 focus:ring-red-400 focus:border-red-400 transition placeholder-gray-400';

export default function Profile() {
    const { user, getToken, completeOnboarding, isNewUser } = useAppAuth();
    const navigate = useNavigate();

    const navigateAfterOnboarding = () => {
        const pendingJob = sessionStorage.getItem('pending_apply_job');
        if (pendingJob) {
            sessionStorage.removeItem('pending_apply_job');
            navigate(`/apply/${encodeURIComponent(pendingJob)}`, { replace: true });
        } else {
            navigate('/home', { replace: true });
        }
    };

    const [currentStep, setCurrentStep] = useState(1);
    const [stepDirection, setStepDirection] = useState(1);
    const totalSteps = 5;

    const [firstName, setFirstName] = useState(() => user?.name?.split(' ')[0] || '');
    const [lastName, setLastName] = useState(() => user?.name?.split(' ').slice(1).join(' ') || '');
    const [designation, setDesignation] = useState(() => user?.publicMetadata?.designation || '');
    const [resumeFile, setResumeFile] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef(null);

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [fieldErrors, setFieldErrors] = useState({});

    const [educationList, setEducationList] = useState([
        { id: 'edu-initial', college: '', degree: '', major: '', cgpa: '', startDate: '', graduationDate: '', currentlyStudying: false }
    ]);

    const [experienceList, setExperienceList] = useState([]);
    const [skills, setSkills] = useState([]);
    const [skillDuplicateError, setSkillDuplicateError] = useState('');
    const [referralCode, setReferralCode] = useState(() => localStorage.getItem('referral_code') || '');
    const [phoneCountryCode, setPhoneCountryCode] = useState('+91');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [linkedinUrl, setLinkedinUrl] = useState('');
    const [noLinkedin, setNoLinkedin] = useState(false);
    const [githubUrl, setGithubUrl] = useState('');
    const [universities, setUniversities] = useState([]);
    const [profileLoadError, setProfileLoadError] = useState(null);
    const [universitiesLoadError, setUniversitiesLoadError] = useState(null);
    const [step5Substep, setStep5Substep] = useState(1);
    const [step5ConfirmCooldown, setStep5ConfirmCooldown] = useState(0);
    const [step5Loading, setStep5Loading] = useState(false);
    const [step5Error, setStep5Error] = useState('');
    const [step5StatusMsg, setStep5StatusMsg] = useState('');
    const [whatsappConsent, setWhatsappConsent] = useState(false);

    const { parsedData, isParsing, parseError, hasUploaded, uploadAndParse } = useResumeParse(getToken);
    const [autoFilledFields, setAutoFilledFields] = useState(new Set());

    // Apply parsed resume data to form fields
    useEffect(() => {
        if (!parsedData) return;
        const filled = new Set();

        // Auto-fill basic profile fields (name, phone, URLs)
        const currentState = { firstName, lastName, phoneNumber, phoneCountryCode, linkedinUrl, noLinkedin, githubUrl };
        const onboardingFilled = getAutoFilledFields(parsedData, currentState);
        if (onboardingFilled.size > 0) {
            const updated = mapParsedToOnboarding(parsedData, currentState);
            if (onboardingFilled.has('firstName')) { setFirstName(updated.firstName); filled.add('firstName'); }
            if (onboardingFilled.has('lastName')) { setLastName(updated.lastName); filled.add('lastName'); }
            if (onboardingFilled.has('phoneNumber')) {
                setPhoneCountryCode(updated.phoneCountryCode);
                setPhoneNumber(updated.phoneNumber);
                filled.add('phoneNumber');
            }
            if (onboardingFilled.has('linkedinUrl')) { setLinkedinUrl(updated.linkedinUrl); filled.add('linkedinUrl'); }
            if (onboardingFilled.has('githubUrl')) { setGithubUrl(updated.githubUrl); filled.add('githubUrl'); }
        }

        // Auto-fill education. Prefer the rich structured `educationList`
        // populated by the multi-pass + Doc Intel pipeline (multiple
        // entries with college, degree, major, cgpa, dates). Fall back to
        // the flat regex fields (college / degree / cgpa) when the rich
        // pipeline hasn't returned data yet — typical during the first
        // ~30s of polling, since rich extraction is async.
        const richEducation = Array.isArray(parsedData.educationList) ? parsedData.educationList : null;
        if (richEducation && richEducation.length > 0) {
            setEducationList((prev) => {
                const first = prev[0];
                const isFirstEmpty = !first || (!first.college && !first.degree && !first.major && !first.cgpa);
                if (!isFirstEmpty) return prev;
                const hydrated = richEducation.map((e, idx) => ({
                    id: `edu-rich-${idx}`,
                    college: e.college || '',
                    degree: e.degree || '',
                    major: e.major || '',
                    cgpa: e.cgpa != null ? String(e.cgpa) : '',
                    startDate: e.startDate || '',
                    graduationDate: e.graduationDate === 'Present' ? '' : (e.graduationDate || ''),
                    currentlyStudying: !!e.currentlyStudying || e.graduationDate === 'Present',
                }));
                ['college', 'degree', 'major', 'cgpa', 'startDate', 'graduationDate'].forEach((f) => filled.add(f));
                return hydrated;
            });
        } else if (parsedData.college || parsedData.degree) {
            setEducationList((prev) => {
                const first = prev[0];
                if (first && !first.college && !first.degree) {
                    const copy = { ...first };
                    if (parsedData.college) { copy.college = parsedData.college; filled.add('college'); }
                    if (parsedData.degree) { copy.degree = parsedData.degree; filled.add('degree'); }
                    if (parsedData.cgpa != null) { copy.cgpa = String(parsedData.cgpa); filled.add('cgpa'); }
                    return [copy, ...prev.slice(1)];
                }
                return prev;
            });
        }

        // Auto-fill experience from the rich pipeline. The legacy regex
        // pass never extracted experience, so there is no fallback here —
        // an empty experienceList just means the rich pass hasn't completed.
        // BE shape (RichExperience): {role, name, location, startDate,
        // endDate, currentlyWorking, description}. FE form shape adds
        // {category, city, country} — `location` is a free-form string,
        // we put it in `city` and leave `country` for the user to fill.
        const richExperience = Array.isArray(parsedData.experienceList) ? parsedData.experienceList : null;
        if (richExperience && richExperience.length > 0) {
            setExperienceList((prev) => {
                if (prev.length > 0) return prev;
                filled.add('experienceList');
                return richExperience.map((e, idx) => ({
                    id: `exp-rich-${idx}`,
                    category: e.category || '',
                    name: e.name || e.company || '',
                    role: e.role || e.title || '',
                    city: e.city || e.location || '',
                    country: e.country || '',
                    description: e.description || '',
                    startDate: e.startDate || '',
                    endDate: e.endDate === 'Present' ? '' : (e.endDate || ''),
                    currentlyWorking: !!e.currentlyWorking || e.endDate === 'Present',
                }));
            });
        }

        // Auto-fill skills from parsed data
        if (parsedData.skills?.length > 0) {
            setSkills((prev) => {
                if (prev.length > 0 && prev.some(s => s !== '')) return prev;
                filled.add('skills');
                return parsedData.skills.slice(0, 15);
            });
        }

        if (filled.size > 0) setAutoFilledFields(filled);
    }, [parsedData]); // eslint-disable-line react-hooks/exhaustive-deps

    // Clear auto-fill badge when user edits a field
    const clearAutoFill = useCallback((field) => {
        setAutoFilledFields((prev) => {
            if (!prev.has(field)) return prev;
            const next = new Set(prev);
            next.delete(field);
            return next;
        });
    }, []);

    useEffect(() => {
        if (!getToken || isNewUser) return;
        let cancelled = false;
        setProfileLoadError(null);
        (async () => {
            try {
                const token = await getToken();
                if (!token || cancelled) return;
                const p = await getProfile(token);
                if (cancelled || !p) return;
                if (p.phoneNumber) {
                    const { countryCode, number } = parsePhoneForDisplay(p.phoneNumber);
                    setPhoneCountryCode(countryCode);
                    setPhoneNumber(number);
                }
                if (p.linkedinUrl) setLinkedinUrl(p.linkedinUrl);
                if (!p.linkedinUrl && p.noLinkedin) setNoLinkedin(true);
                if (p.githubUrl) setGithubUrl(p.githubUrl);
                if (Array.isArray(p.skills) && p.skills.length > 0) setSkills(p.skills);
                if (p.designation) setDesignation(p.designation);
                if (p.educationList?.length > 0) setEducationList(p.educationList);
                if (p.experienceList?.length > 0) setExperienceList(p.experienceList);
                const status = p.onboardingStatus;
                if (status) {
                    if (status.isComplete || status.step4) {
                        completeOnboarding();
                        navigateAfterOnboarding();
                        return;
                    }
                    // Map old 4-step status to new 5-step flow
                    if (status.step1 && status.step2 && status.step3) setCurrentStep(5);
                    else if (status.step1 && status.step2 && !status.step3) setCurrentStep(4);
                    else if (status.step1 && !status.step2) setCurrentStep(3);
                }
            } catch (e) {
                if (!cancelled) {
                    setProfileLoadError('Failed to load profile. Please refresh.');
                    void e;
                }
            }
        })();
        return () => { cancelled = true; };
    }, [isNewUser, getToken, completeOnboarding, navigate]);

    useEffect(() => {
        let cancelled = false;
        setUniversitiesLoadError(null);
        import('../../data/universities.json')
            .then((data) => {
                if (cancelled) return;
                const unique = Array.from(new Set(data.default.map(u => u.name))).map(name => ({ name }));
                setUniversities(unique);
            })
            .catch((err) => {
                if (!cancelled) {
                    setUniversitiesLoadError('Could not load universities list.');
                    void err;
                }
            });
        return () => { cancelled = true; };
    }, []);

    useEffect(() => {
        if (step5ConfirmCooldown <= 0) return;
        const timer = setTimeout(() => setStep5ConfirmCooldown((c) => c - 1), 1000);
        return () => clearTimeout(timer);
    }, [step5ConfirmCooldown]);

    // Map 5-step to backend 4-step sync
    const syncProgressBackground = async (newStepIndex) => {
        try {
            const token = await getToken();
            // Filter to only complete education entries (with CGPA) to avoid backend validation errors
            const completeEducation = educationList.filter(
                (edu) => edu.cgpa && String(edu.cgpa).trim() !== ''
            );
            const payload = {
                onboardingStatus: {
                    step1: newStepIndex > 2, // Steps 1+2 = old step1
                    step2: newStepIndex > 3,
                    step3: newStepIndex > 4,
                    step4: false,
                    isComplete: false
                },
                designation,
                educationList: completeEducation,
                experienceList,
                skills: dedupeSkillsPreservingOrder(skills)
            };
            syncOnboarding(token, payload).catch((e) => void e);
        } catch (e) {
            void e;
        }
    };

    const universityNames = universities.map(u => u.name);

    const handleDragOver = (e) => { e.preventDefault(); setIsDragging(true); };
    const handleDragLeave = (e) => { e.preventDefault(); setIsDragging(false); };
    const handleResumeFile = (file) => {
        if (!file) return;
        const result = validateResumeFile(file);
        if (result.valid) {
            setResumeFile(file);
            setFieldErrors(prev => ({ ...prev, resume: null }));
            uploadAndParse(file);
        } else {
            setFieldErrors(prev => ({ ...prev, resume: result.error }));
        }
    };
    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        handleResumeFile(e.dataTransfer.files?.[0]);
    };
    const handleFileSelect = (e) => {
        handleResumeFile(e.target.files?.[0]);
    };

    const addEducation = () => setEducationList((prev) => [
        ...prev,
        { id: crypto.randomUUID?.() ?? Date.now(), college: '', degree: '', major: '', cgpa: '', startDate: '', graduationDate: '', currentlyStudying: false }
    ]);
    const updateEducation = (index, field, value) => {
        setEducationList((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], [field]: value };
            return updated;
        });
    };
    const removeEducation = (index) => setEducationList((prev) => prev.filter((_, i) => i !== index));

    const addExperience = () => setExperienceList((prev) => [
        ...prev,
        { id: crypto.randomUUID?.() ?? Date.now(), category: '', name: '', role: '', city: '', country: '', description: '', startDate: '', endDate: '', currentlyWorking: false }
    ]);
    const updateExperience = (index, field, value) => {
        setExperienceList((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], [field]: value };
            return updated;
        });
    };
    const removeExperience = (index) => setExperienceList((prev) => prev.filter((_, i) => i !== index));

    const addSkill = () => setSkills((prev) => (prev.length >= 15 ? prev : [...prev, '']));
    const updateSkill = (index, value) => {
        if (String(value).trim() && skillExistsElsewhere(skills, index, value)) {
            setSkillDuplicateError('That skill is already in your list. Each skill can only be added once.');
            return;
        }
        setSkillDuplicateError('');
        setSkills((prev) => {
            const s = [...prev];
            s[index] = value;
            return s;
        });
    };
    const removeSkill = (index) => setSkills((prev) => prev.filter((_, i) => i !== index));

    useEffect(() => {
        if (!hasDuplicateSkills(skills)) setSkillDuplicateError('');
    }, [skills]);

    const validateStep = (step) => {
        const errors = {};
        if (step === 1) {
            if (!firstName.trim()) errors.firstName = 'First name is required.';
            if (!lastName.trim()) errors.lastName = 'Last name is required.';
            if (!phoneNumber.trim() || phoneNumber.replace(/\D/g, '').length !== 10) {
                errors.phoneNumber = 'Phone number must be exactly 10 digits.';
            }
        }
        if (step === 2) {
            if (isNewUser && !resumeFile) errors.resume = 'Resume upload (PDF) is required.';
            if (!noLinkedin) {
                if (!linkedinUrl.trim()) errors.linkedinUrl = 'LinkedIn profile URL is required.';
                else if (!isValidLinkedInUrl(linkedinUrl)) errors.linkedinUrl = 'Enter a valid LinkedIn URL (e.g. https://linkedin.com/in/username).';
            }
            if (githubUrl.trim() && !isValidGithubUrl(githubUrl)) {
                errors.githubUrl = 'Enter a valid GitHub URL (e.g. https://github.com/username).';
            }
        }
        if (step === 3) {
            if (educationList.length === 0) errors.education = 'At least one education entry is required.';
            educationList.forEach((edu, i) => {
                const cgpaErr = validateEducationCgpa(edu.cgpa);
                if (cgpaErr) errors[`edu_cgpa_${i}`] = cgpaErr;
                if (!edu.college || !String(edu.college).trim()) errors[`edu_college_${i}`] = 'College is required.';
                if (edu.startDate && edu.graduationDate && !edu.currentlyStudying && new Date(edu.startDate) > new Date(edu.graduationDate)) {
                    errors[`edu_dates_${i}`] = 'Start date cannot be after graduation date.';
                }
            });
        }
        if (step === 4) {
            if (hasDuplicateSkills(skills)) errors.skills = 'Remove duplicate skills.';
            const uniqueSkills = dedupeSkillsPreservingOrder(skills);
            if (uniqueSkills.length < 3) errors.skills = 'Add at least 3 skills.';
            if (uniqueSkills.length > 15) errors.skills = 'Maximum 15 skills allowed.';
            experienceList.forEach((exp, i) => {
                if (exp.startDate && exp.endDate && !exp.currentlyWorking && new Date(exp.startDate) > new Date(exp.endDate)) {
                    errors[`exp_dates_${i}`] = 'Start date cannot be after end date.';
                }
            });
        }
        return errors;
    };

    // Scrolls the first errored field into view and focuses it. Without
    // this, users at the bottom of a long form click Continue / Submit
    // and nothing visibly happens — the error banner is at the top, off
    // screen. They assume the button is broken and churn. We anchor each
    // error message with id={`field-error-${key}`}; this helper resolves
    // the first key in `errors` and pages back to it.
    const scrollToFirstError = useCallback((errors) => {
        const firstKey = Object.keys(errors)[0];
        if (!firstKey) return;
        // Defer to after React commits the new fieldErrors so the
        // anchor element exists when we look for it.
        requestAnimationFrame(() => {
            const el = document.getElementById(`field-error-${firstKey}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                // Try to focus the input that lives in the same field
                // group (sibling input/select via the row container).
                const group = el.closest('[data-field-group]');
                const focusable = group?.querySelector('input, select, textarea, button');
                if (focusable && typeof focusable.focus === 'function') {
                    setTimeout(() => focusable.focus({ preventScroll: true }), 250);
                }
            }
        });
    }, []);

    const nextStep = () => {
        const errors = validateStep(currentStep);
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            setError(Object.values(errors)[0]);
            scrollToFirstError(errors);
            return;
        }
        setError(null);
        setFieldErrors({});
        setStepDirection(1);
        const nextIdx = Math.min(currentStep + 1, totalSteps);
        setCurrentStep(nextIdx);
        syncProgressBackground(nextIdx);
    };
    const prevStep = () => {
        setError(null);
        setFieldErrors({});
        setStepDirection(-1);
        setCurrentStep((prev) => Math.max(prev - 1, 1));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validate all steps
        for (let s = 1; s <= 4; s++) {
            const errors = validateStep(s);
            if (Object.keys(errors).length > 0) {
                setFieldErrors(errors);
                setError(Object.values(errors)[0]);
                setStepDirection(-1);
                setCurrentStep(s);
                scrollToFirstError(errors);
                return;
            }
        }

        setSubmitting(true);
        setError(null);
        setFieldErrors({});

        try {
            const token = await getToken();
            if (!token) throw new Error('No session token');

            if (resumeFile && !hasUploaded) await uploadResume(token, resumeFile);

            const normEdu = normalizeEducationForApi(educationList);
            const normExp = normalizeExperienceForApi(experienceList);
            const skillsFiltered = dedupeSkillsPreservingOrder(skills);
            const fullPhone = buildFullPhoneFromForm({ phoneCountryCode, phoneNumber }, '');
            const displayName = `${firstName.trim()} ${lastName.trim()}`.trim();
            await updateProfile(token, { educationList: normEdu, experienceList: normExp, skills: skillsFiltered, referredBy: referralCode, designation, phoneNumber: fullPhone, linkedinUrl: noLinkedin ? '' : linkedinUrl.trim(), noLinkedin, githubUrl: githubUrl.trim() || undefined, displayName });

            await syncOnboarding(token, {
                onboardingStatus: { step1: true, step2: true, step3: true, step4: true, isComplete: true },
                designation,
                educationList: normEdu,
                experienceList: normExp,
                skills: skillsFiltered
            }).catch(e => void e);
            completeOnboarding();

            if (referralCode) {
                localStorage.setItem('referral_code', referralCode);
            }

            const hasIIT = educationList.some(edu => /\bIIT\b|Indian Institute of Technology/i.test(edu.college));
            const whatsappLink = hasIIT
                ? (import.meta.env.VITE_IIT_COMMUNITY_LINK || 'https://chat.whatsapp.com/')
                : (import.meta.env.VITE_GENERAL_COMMUNITY_LINK || 'https://chat.whatsapp.com/');

            try {
                sessionStorage.setItem('success_whatsapp_link', whatsappLink);
            } catch { /* ignore */ }
            setStep5Substep(1);
            setStepDirection(1);
            setCurrentStep(5);
        } catch (err) {
            void err;
            setError(err.response?.data?.error || 'Failed to save profile. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const WHATSAPP_LINK = (() => {
        const fromStorage = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('success_whatsapp_link') : null;
        if (fromStorage) return fromStorage;
        const hasIIT = educationList.some(edu => /\bIIT\b|Indian Institute of Technology/i.test(edu.college));
        return hasIIT
            ? (import.meta.env.VITE_IIT_COMMUNITY_LINK || 'https://chat.whatsapp.com/')
            : (import.meta.env.VITE_GENERAL_COMMUNITY_LINK || 'https://chat.whatsapp.com/');
    })();

    const handleStep5JoinClick = async () => {
        const ref = (referralCode || localStorage.getItem('referral_code') || '').trim().toUpperCase();
        let vid = localStorage.getItem('visitor_id');
        if (!vid) {
            vid = crypto.randomUUID?.() || String(Date.now());
            localStorage.setItem('visitor_id', vid);
        }
        setStep5Error('');
        setStep5Loading(true);
        try {
            if (ref) await recordJoinIntent(ref, vid);
            window.open(WHATSAPP_LINK, '_blank', 'noopener,noreferrer');
            setStep5Substep(2);
            setStep5ConfirmCooldown(5);
        } catch (err) {
            void err;
            setStep5Error(ref ? 'Failed to record join intent. Please try again.' : 'Something went wrong. Please try again.');
        } finally {
            setStep5Loading(false);
        }
    };

    const handleStep5Confirm = async () => {
        const ref = (referralCode || localStorage.getItem('referral_code') || '').trim().toUpperCase();
        let vid = localStorage.getItem('visitor_id');
        if (!vid) {
            vid = crypto.randomUUID?.() || String(Date.now());
            localStorage.setItem('visitor_id', vid);
        }
        setStep5Error('');
        setStep5Loading(true);
        try {
            if (ref && vid) await confirmJoin(ref, vid, (await getToken().catch(() => null)) || undefined);
            setStep5StatusMsg(ref ? 'Thank you for confirming! Your join has been recorded.' : 'Your profile is complete!');
            const apiToken = await getToken();
            if (whatsappConsent) {
                updateWhatsappConsent(apiToken, true).catch(() => {});
            }
            const profileData = await getProfile(apiToken);
            await syncOnboarding(apiToken, {
                onboardingStatus: { step1: true, step2: true, step3: true, step4: true, isComplete: true },
                designation: profileData.designation || '',
                educationList: profileData.educationList || [],
                experienceList: profileData.experienceList || [],
                skills: profileData.skills || []
            });
            completeOnboarding();
            setStep5Substep(3);
        } catch (err) {
            void err;
            const backendMsg = err.response?.data?.error || '';
            if (ref && backendMsg === 'join intent not found') {
                setStep5Error("Please click 'Join WhatsApp Community' first, then after joining the group return here and click 'Yes, I Joined!'");
            } else if (ref && backendMsg === 'confirmation too fast') {
                setStep5Error('Please wait at least 5 seconds after opening the WhatsApp link before confirming.');
            } else if (ref && backendMsg === 'already confirmed') {
                setStep5Error('You have already confirmed. You can go to Dashboard.');
            } else if (backendMsg) {
                setStep5Error(backendMsg);
            } else {
                setStep5Error('Failed to complete. Please try again.');
            }
        } finally {
            setStep5Loading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex justify-center py-10 px-4 sm:px-6 lg:px-8 font-sans">
            <div className="w-full max-w-4xl bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden relative">

                {/* Header */}
                <div className="flex items-center justify-between px-8 py-5 border-b border-gray-100">
                    <div className="flex items-center gap-2 cursor-pointer" onClick={() => !isNewUser && navigate('/home')}>
                        <img src="/adzzat-logo-full.png" alt="Adzzat Logo" className="object-contain h-8" />
                    </div>
                    {!isNewUser && (
                        <button onClick={() => navigate('/home')} className="w-8 h-8 flex items-center justify-center bg-gray-100 hover:bg-gray-200 text-gray-500 rounded-md transition cursor-pointer">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                    )}
                </div>

                {/* Stepper */}
                <div className="px-4 pt-6">
                    <OnboardingStepper steps={STEP_LABELS} currentStep={currentStep} totalSteps={totalSteps} />
                </div>

                {/* Content */}
                <div className="px-8 py-6 min-h-[500px]">
                    {error && (
                        <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-lg text-sm font-medium">{error}</div>
                    )}
                    {(profileLoadError || universitiesLoadError) && (
                        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-sm">
                            {[profileLoadError, universitiesLoadError].filter(Boolean).join(' ')}
                        </div>
                    )}

                    <AnimatedStep direction={stepDirection} stepKey={currentStep}>
                        {/* ===== STEP 1: About You ===== */}
                        {currentStep === 1 && (
                            <div>
                                <h2 className="text-3xl font-semibold text-gray-900 mb-2 tracking-tight">About You</h2>
                                <p className="text-gray-500 mb-2 text-sm">{STEP_MOTIVATION[0]}</p>
                                <p className="text-gray-400 mb-8 border-b border-gray-100 pb-6 text-xs">Fields marked * are required.</p>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    <div>
                                        <label className="flex items-center gap-2 text-xs font-medium text-gray-700 mb-1.5">First Name {REQUIRED} <AutoFillBadge visible={autoFilledFields.has('firstName')} /></label>
                                        <input
                                            type="text"
                                            value={firstName}
                                            onChange={(e) => { setFirstName(e.target.value); clearAutoFill('firstName'); setFieldErrors(prev => ({ ...prev, firstName: null })); }}
                                            className={fieldErrors.firstName ? INPUT_ERROR_CLASS : INPUT_CLASS}
                                            placeholder="John"
                                        />
                                        {fieldErrors.firstName && <p className="text-xs text-red-500 mt-1">{fieldErrors.firstName}</p>}
                                    </div>
                                    <div>
                                        <label className="flex items-center gap-2 text-xs font-medium text-gray-700 mb-1.5">Last Name {REQUIRED} <AutoFillBadge visible={autoFilledFields.has('lastName')} /></label>
                                        <input
                                            type="text"
                                            value={lastName}
                                            onChange={(e) => { setLastName(e.target.value); clearAutoFill('lastName'); setFieldErrors(prev => ({ ...prev, lastName: null })); }}
                                            className={fieldErrors.lastName ? INPUT_ERROR_CLASS : INPUT_CLASS}
                                            placeholder="Doe"
                                        />
                                        {fieldErrors.lastName && <p className="text-xs text-red-500 mt-1">{fieldErrors.lastName}</p>}
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1.5">Email Address</label>
                                        <input disabled type="text" value={user?.email || ''} className="w-full text-sm p-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-400 outline-none" placeholder="e.g. john@example.com" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1.5">Designation <span className="text-gray-400 font-normal">(optional)</span></label>
                                        <input type="text" value={designation} onChange={(e) => setDesignation(e.target.value)} className={INPUT_CLASS} placeholder="e.g. AI Specialist" />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="flex items-center gap-2 text-xs font-medium text-gray-700 mb-1.5">Phone number {REQUIRED} <AutoFillBadge visible={autoFilledFields.has('phoneNumber')} /></label>
                                        <div className="flex gap-2">
                                            <input
                                                type="text"
                                                value={phoneCountryCode}
                                                onChange={(e) => {
                                                    const v = e.target.value;
                                                    if (v === '' || /^\+?\d{0,4}$/.test(v)) setPhoneCountryCode(v || '+');
                                                }}
                                                className="w-16 text-sm p-3 bg-white border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition placeholder-gray-400 text-center"
                                                placeholder="+91"
                                                maxLength={5}
                                            />
                                            <input
                                                type="tel"
                                                inputMode="numeric"
                                                value={phoneNumber}
                                                onChange={(e) => {
                                                    const v = e.target.value.replace(/\D/g, '').slice(0, 10);
                                                    setPhoneNumber(v);
                                                    setFieldErrors(prev => ({ ...prev, phoneNumber: null }));
                                                }}
                                                className={`flex-1 text-sm p-3 bg-white border rounded-lg outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition placeholder-gray-400 ${fieldErrors.phoneNumber ? 'border-red-300' : 'border-gray-200'}`}
                                                placeholder="10-digit number"
                                                maxLength={10}
                                            />
                                        </div>
                                        {fieldErrors.phoneNumber && <p className="text-xs text-red-500 mt-1">{fieldErrors.phoneNumber}</p>}
                                        {!fieldErrors.phoneNumber && phoneNumber.length > 0 && phoneNumber.replace(/\D/g, '').length !== 10 && (
                                            <p className="text-xs text-amber-500 mt-1">Enter exactly 10 digits.</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ===== STEP 2: Resume & Links ===== */}
                        {currentStep === 2 && (
                            <div>
                                <h2 className="text-3xl font-semibold text-gray-900 mb-2 tracking-tight">Resume & Links</h2>
                                <p className="text-gray-500 mb-2 text-sm">{STEP_MOTIVATION[1]}</p>
                                <p className="text-gray-400 mb-8 border-b border-gray-100 pb-6 text-xs">Upload your resume and add your professional profiles.</p>

                                <div className="space-y-8">
                                    {/* Resume */}
                                    <div>
                                        <h3 className="text-lg font-semibold text-gray-900 mb-4 tracking-tight">Resume {isNewUser ? REQUIRED : <span className="text-xs font-normal text-gray-400">(optional for existing)</span>}</h3>
                                        <div
                                            className={`border border-dashed rounded-xl p-10 text-center cursor-pointer transition-all ${fieldErrors.resume ? 'border-red-300 bg-red-50/30' : isDragging ? 'border-brand-navy bg-blue-50/50' : 'border-gray-300 hover:border-gray-400 bg-gray-50/50'}`}
                                            onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}
                                            onClick={() => fileInputRef.current?.click()}
                                        >
                                            <input type="file" ref={fileInputRef} className="hidden" accept="application/pdf" onChange={handleFileSelect} />
                                            {resumeFile ? (
                                                <div className="flex flex-col items-center">
                                                    <div className="w-12 h-12 bg-green-100 text-green-600 rounded-lg flex items-center justify-center mb-3">
                                                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>
                                                    </div>
                                                    <span className="text-brand-navy font-semibold text-sm">{resumeFile.name} ({(resumeFile.size / 1024 / 1024).toFixed(2)} MB)</span>
                                                    <span className="text-xs text-gray-500 mt-2 hover:text-brand-navy">Click or drag another file to replace</span>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center">
                                                    <div className="w-12 h-12 bg-white border border-gray-200 text-brand-navy rounded-lg flex items-center justify-center mb-4 shadow-sm">
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                                                    </div>
                                                    <span className="font-semibold text-gray-900 text-sm">Click to upload or drag and drop</span>
                                                    <span className="text-xs text-gray-500 mt-1 mb-4">PDF up to 10MB</span>
                                                    <button type="button" className="px-5 py-2 bg-white border border-gray-200 shadow-sm rounded-lg text-sm font-semibold text-gray-700 hover:bg-gray-50 transition cursor-pointer">Select File</button>
                                                </div>
                                            )}
                                        </div>
                                        {fieldErrors.resume && <p className="text-xs text-red-500 mt-2">{fieldErrors.resume}</p>}
                                        {isParsing && (
                                            <div className="flex items-center gap-2 mt-2 text-xs text-sky-600">
                                                <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>
                                                Analyzing your resume...
                                            </div>
                                        )}
                                        {parseError && <p className="text-xs text-amber-600 mt-2">Resume uploaded, but auto-fill unavailable.</p>}
                                    </div>

                                    {/* Links */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                        <div>
                                            <label className="flex items-center gap-2 text-xs font-medium text-gray-700 mb-1.5">LinkedIn profile URL {noLinkedin ? <span className="text-gray-400 font-normal">(optional)</span> : <span className="text-red-500">*</span>} <AutoFillBadge visible={autoFilledFields.has('linkedinUrl')} /></label>
                                            <input type="url" value={linkedinUrl} onChange={(e) => { setLinkedinUrl(e.target.value); clearAutoFill('linkedinUrl'); setFieldErrors(prev => ({ ...prev, linkedinUrl: null })); }} disabled={noLinkedin} className={`${fieldErrors.linkedinUrl ? INPUT_ERROR_CLASS : INPUT_CLASS} ${noLinkedin ? 'opacity-50 cursor-not-allowed !bg-gray-50' : ''}`} placeholder="https://linkedin.com/in/username" />
                                            {fieldErrors.linkedinUrl && <p className="text-xs text-red-500 mt-1">{fieldErrors.linkedinUrl}</p>}
                                            <label className="flex items-center gap-2 mt-2 cursor-pointer select-none">
                                                <input type="checkbox" checked={noLinkedin} onChange={(e) => { setNoLinkedin(e.target.checked); if (e.target.checked) { setLinkedinUrl(''); setFieldErrors(prev => ({ ...prev, linkedinUrl: null })); setError(null); } }} className="w-3.5 h-3.5 rounded border-gray-300 text-brand-navy focus:ring-brand-navy" />
                                                <span className="text-xs text-gray-500">I don't have a LinkedIn</span>
                                            </label>
                                        </div>
                                        <div>
                                            <label className="flex items-center gap-2 text-xs font-medium text-gray-700 mb-1.5">GitHub profile URL <span className="text-gray-400 font-normal">(optional)</span> <AutoFillBadge visible={autoFilledFields.has('githubUrl')} /></label>
                                            <input type="url" value={githubUrl} onChange={(e) => { setGithubUrl(e.target.value); clearAutoFill('githubUrl'); setFieldErrors(prev => ({ ...prev, githubUrl: null })); }} className={fieldErrors.githubUrl ? INPUT_ERROR_CLASS : INPUT_CLASS} placeholder="https://github.com/username" />
                                            {fieldErrors.githubUrl && <p className="text-xs text-red-500 mt-1">{fieldErrors.githubUrl}</p>}
                                        </div>
                                        <div className="md:col-span-2">
                                            <label className="block text-xs font-medium text-gray-700 mb-1.5">Referral Code <span className="text-gray-400 font-normal">(optional)</span></label>
                                            <input
                                                type="text"
                                                value={referralCode}
                                                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                                                className={INPUT_CLASS}
                                                placeholder="e.g. REF123"
                                            />
                                            {localStorage.getItem('referral_code') && referralCode === localStorage.getItem('referral_code') && (
                                                <p className="text-xs text-green-600 mt-1">Auto-applied from your invite link!</p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ===== STEP 3: Education ===== */}
                        {currentStep === 3 && (
                            <div>
                                <h2 className="text-3xl font-semibold text-gray-900 mb-2 tracking-tight">Education Details</h2>
                                <p className="text-gray-500 mb-2 text-sm">{STEP_MOTIVATION[2]}</p>
                                <p className="text-gray-400 mb-8 border-b border-gray-100 pb-6 text-xs">Please provide your academic qualifications. Fields marked * are required.</p>

                                <div className="space-y-6">
                                    {educationList.map((edu, index) => (
                                        <div key={edu.id ?? `edu-${index}`} className="p-6 bg-white border border-gray-200 rounded-xl relative shadow-sm">
                                            {educationList.length > 1 && (
                                                <button type="button" onClick={() => removeEducation(index)} className="absolute top-5 right-5 text-gray-400 hover:text-red-500 transition cursor-pointer">
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                                                </button>
                                            )}
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                                <div>
                                                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Highest Degree {REQUIRED}</label>
                                                    <Combobox
                                                        options={INDIAN_DEGREES}
                                                        value={edu.degree}
                                                        onChange={(val) => updateEducation(index, 'degree', val)}
                                                        placeholder="e.g. B.Tech"
                                                        allowCustom
                                                        customLabel="Custom degree"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Field of Study {REQUIRED}</label>
                                                    <input required type="text" value={edu.major} onChange={(e) => updateEducation(index, 'major', e.target.value)} className={INPUT_CLASS} placeholder="e.g. Computer Science" />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-medium text-gray-700 mb-1.5">University / Institution {REQUIRED}</label>
                                                    <Combobox
                                                        options={universityNames}
                                                        value={edu.college || ''}
                                                        onChange={(val) => updateEducation(index, 'college', val)}
                                                        placeholder="Search university..."
                                                        allowCustom
                                                        customLabel="Other"
                                                        error={!!fieldErrors[`edu_college_${index}`]}
                                                        emptyMessage="No universities found — type to enter custom"
                                                    />
                                                    {fieldErrors[`edu_college_${index}`] && <p id={`field-error-edu_college_${index}`} className="text-xs text-red-500 mt-1">{fieldErrors[`edu_college_${index}`]}</p>}
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-medium text-gray-700 mb-1.5">CGPA {REQUIRED}</label>
                                                    <input
                                                        type="text"
                                                        value={edu.cgpa}
                                                        onChange={(e) => {
                                                            const v = e.target.value;
                                                            if (v === '' || /^\d*\.?\d*$/.test(v)) updateEducation(index, 'cgpa', v);
                                                        }}
                                                        className={`${validateEducationCgpa(edu.cgpa) ? INPUT_ERROR_CLASS : INPUT_CLASS}`}
                                                        placeholder="e.g. 8.5 (0-10)"
                                                    />
                                                    {validateEducationCgpa(edu.cgpa) && <p id={`field-error-edu_cgpa_${index}`} className="text-xs text-red-500 mt-1">{validateEducationCgpa(edu.cgpa)}</p>}
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Start Date (MM/YYYY) {REQUIRED}</label>
                                                    <MonthPicker value={edu.startDate} onChange={(val) => updateEducation(index, 'startDate', val)} placeholder="Select start..." />
                                                </div>
                                                <div>
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <label className="block text-xs font-medium text-gray-700">Graduation Date (MM/YYYY) {REQUIRED}</label>
                                                        <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-navy cursor-pointer select-none">
                                                            <input type="checkbox" checked={edu.currentlyStudying} onChange={(e) => updateEducation(index, 'currentlyStudying', e.target.checked)} className="w-3.5 h-3.5 accent-brand-navy" />
                                                            Currently studying here
                                                        </label>
                                                    </div>
                                                    {edu.currentlyStudying ? (
                                                        <div className="w-full text-sm p-3 bg-blue-50 border border-blue-200 rounded-lg text-brand-navy font-semibold">Present</div>
                                                    ) : (
                                                        <MonthPicker value={edu.graduationDate} onChange={(val) => updateEducation(index, 'graduationDate', val)} placeholder="Select graduation..." />
                                                    )}
                                                    {fieldErrors[`edu_dates_${index}`] && <p id={`field-error-edu_dates_${index}`} className="text-xs text-red-500 mt-1">{fieldErrors[`edu_dates_${index}`]}</p>}
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                    <button type="button" onClick={addEducation} className="flex items-center text-sm font-semibold text-brand-navy hover:text-brand-navy-light transition cursor-pointer mt-4">
                                        <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                                        Add Another Degree
                                    </button>
                                </div>

                                <div className="mt-12 p-4 bg-gray-50 border border-gray-200 rounded-xl flex items-start gap-3">
                                    <div className="mt-0.5 text-brand-navy"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></div>
                                    <div>
                                        <h4 className="text-sm font-semibold text-gray-900 mb-1">Why do we need this?</h4>
                                        <p className="text-xs text-gray-600 leading-relaxed">Verification of academic background is a key part of our onboarding process. Higher educational attainment often allows us to present your profile for more senior consulting opportunities.</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ===== STEP 4: Skills & Experience ===== */}
                        {currentStep === 4 && (
                            <div>
                                <h2 className="text-3xl font-semibold text-gray-900 mb-2 tracking-tight">Skills & Work Experience</h2>
                                <p className="text-gray-500 mb-2 text-sm">{STEP_MOTIVATION[3]}</p>
                                <p className="text-gray-400 mb-6 text-xs">Add at least 3 and at most 15 skills. Work experience is optional.</p>

                                <div className="mb-8 p-6 bg-gray-50 border border-gray-200 rounded-xl">
                                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Skills {REQUIRED}</h3>
                                    <p className="text-xs text-gray-500 mb-4">Add between 3 and 15 skills (e.g. Python, React, Data Analysis). Each skill can only be added once.</p>
                                    {(skillDuplicateError || fieldErrors.skills) && (
                                        <p className="text-sm text-red-600 font-medium bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-3">{skillDuplicateError || fieldErrors.skills}</p>
                                    )}
                                    <div className="space-y-3">
                                        {skills.map((skill, idx) => {
                                            const rowOptions = skillSelectOptionsForRow(SKILLS_OPTIONS, skills, idx);
                                            return (
                                                <div key={`skill-${idx}`} className="flex gap-2 items-center">
                                                    <Combobox
                                                        options={rowOptions.filter(s => s !== 'Other')}
                                                        value={skill || ''}
                                                        onChange={(val) => updateSkill(idx, val)}
                                                        placeholder="Search or type skill..."
                                                        allowCustom
                                                        customLabel="Custom"
                                                        className="flex-1 min-w-[200px]"
                                                    />
                                                    <button type="button" data-skill-index={idx} onClick={(e) => { e.preventDefault(); e.stopPropagation(); const index = Number(e.currentTarget.getAttribute('data-skill-index')); if (!Number.isNaN(index)) removeSkill(index); }} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition focus:outline-none focus:ring-2 focus:ring-brand-navy/30 cursor-pointer shrink-0" aria-label="Remove skill">
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    <button type="button" onClick={addSkill} disabled={skills.length >= 15} className="mt-3 flex items-center text-sm font-semibold text-brand-navy hover:underline disabled:opacity-50 disabled:cursor-not-allowed">
                                        <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                                        Add skill {skills.length < 15 && `(${skills.length}/15)`}
                                    </button>
                                    {hasDuplicateSkills(skills) && (
                                        <p className="text-xs text-red-600 font-medium mt-2">The same skill appears more than once. Change or remove duplicates to continue.</p>
                                    )}
                                    {skills.filter(s => String(s || '').trim()).length > 0 && skills.filter(s => String(s || '').trim()).length < 3 && !hasDuplicateSkills(skills) && (
                                        <p className="text-xs text-amber-600 mt-2">Add at least {3 - skills.filter(s => String(s || '').trim()).length} more skill(s) to continue.</p>
                                    )}
                                </div>

                                <h3 className="text-lg font-semibold text-gray-900 mb-2 border-b border-gray-100 pb-4">Work Experience</h3>
                                <p className="text-gray-500 mb-6 text-sm">Fields marked {REQUIRED} are required.</p>

                                <div className="space-y-6">
                                    {experienceList.map((exp, index) => (
                                        <div key={exp.id ?? `exp-${index}`} className="p-6 bg-white border border-gray-200 rounded-xl relative shadow-sm">
                                            <button type="button" onClick={() => removeExperience(index)} className="absolute top-5 right-5 text-gray-400 hover:text-red-500 transition cursor-pointer">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                                            </button>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                                <div>
                                                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Job Title {REQUIRED}</label>
                                                    <input required type="text" value={exp.role} onChange={(e) => updateExperience(index, 'role', e.target.value)} className={INPUT_CLASS} placeholder="e.g. Senior Data Scientist" />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Company {REQUIRED}</label>
                                                    <input required type="text" value={exp.name} onChange={(e) => updateExperience(index, 'name', e.target.value)} className={INPUT_CLASS} placeholder="e.g. Google" />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Start Date (MM/YYYY) {REQUIRED}</label>
                                                    <MonthPicker value={exp.startDate} onChange={(val) => updateExperience(index, 'startDate', val)} placeholder="Select start..." />
                                                </div>
                                                <div>
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <label className="block text-xs font-medium text-gray-700">End Date (MM/YYYY) {REQUIRED}</label>
                                                        <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-navy cursor-pointer select-none">
                                                            <input type="checkbox" checked={exp.currentlyWorking} onChange={(e) => updateExperience(index, 'currentlyWorking', e.target.checked)} className="w-3.5 h-3.5 accent-brand-navy" />
                                                            Currently working here
                                                        </label>
                                                    </div>
                                                    {exp.currentlyWorking ? (
                                                        <div className="w-full text-sm p-3 bg-blue-50 border border-blue-200 rounded-lg text-brand-navy font-semibold">Present</div>
                                                    ) : (
                                                        <MonthPicker value={exp.endDate} onChange={(val) => updateExperience(index, 'endDate', val)} placeholder="Select end..." />
                                                    )}
                                                    {fieldErrors[`exp_dates_${index}`] && <p id={`field-error-exp_dates_${index}`} className="text-xs text-red-500 mt-1">{fieldErrors[`exp_dates_${index}`]}</p>}
                                                </div>
                                                <div className="md:col-span-2">
                                                    <label className="block text-xs font-medium text-gray-700 mb-1.5">Description of Responsibilities</label>
                                                    <textarea value={exp.description} onChange={(e) => updateExperience(index, 'description', e.target.value)} rows="4" className={INPUT_CLASS} placeholder="Briefly describe your core responsibilities and key achievements..." />
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                    <button type="button" onClick={addExperience} className="flex items-center text-sm font-semibold text-brand-navy hover:text-brand-navy-light transition cursor-pointer mt-4">
                                        <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                                        Add Another Experience
                                    </button>

                                    {experienceList.length === 0 && (
                                        <p className="text-xs text-gray-400 italic mt-2">No experience entries required — you can skip this step and submit directly.</p>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* ===== STEP 5: Community ===== */}
                        {currentStep === 5 && (
                            <div className="py-4">
                                {step5Substep === 1 && (
                                    <div className="text-center space-y-6">
                                        <h2 className="text-3xl font-semibold text-gray-900 mb-2 tracking-tight">Join Our Community</h2>
                                        <p className="text-gray-500 mb-6">{STEP_MOTIVATION[4]}</p>
                                        {step5Error && (
                                            <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm">{step5Error}</div>
                                        )}
                                        <div className="space-y-4 text-left">
                                            <div className="flex items-start gap-3">
                                                <div className="bg-brand-navy/10 text-brand-navy rounded-full w-6 h-6 flex items-center justify-center font-semibold text-sm shrink-0 mt-0.5">1</div>
                                                <p className="text-gray-700">Click the button below to open WhatsApp</p>
                                            </div>
                                            <div className="flex items-start gap-3 opacity-60">
                                                <div className="bg-gray-100 text-gray-400 rounded-full w-6 h-6 flex items-center justify-center font-semibold text-sm shrink-0 mt-0.5">2</div>
                                                <p className="text-gray-500">Join the group inside the WhatsApp app</p>
                                            </div>
                                            <div className="flex items-start gap-3 opacity-60">
                                                <div className="bg-gray-100 text-gray-400 rounded-full w-6 h-6 flex items-center justify-center font-semibold text-sm shrink-0 mt-0.5">3</div>
                                                <p className="text-gray-500">Return here to confirm your join</p>
                                            </div>
                                        </div>
                                        <label className="flex items-start gap-3 p-3 rounded-xl border border-gray-200 bg-gray-50/70 cursor-pointer hover:bg-gray-100 transition text-left">
                                            <input
                                                type="checkbox"
                                                checked={whatsappConsent}
                                                onChange={(e) => setWhatsappConsent(e.target.checked)}
                                                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-navy focus:ring-brand-navy"
                                            />
                                            <span className="text-sm text-gray-700">
                                                I consent to receive job updates and notifications via WhatsApp from Adzzat.
                                            </span>
                                        </label>
                                        <button
                                            type="button"
                                            onClick={handleStep5JoinClick}
                                            disabled={step5Loading}
                                            className="w-full bg-[#25D366] hover:bg-[#128C7E] text-white font-bold py-3 px-4 rounded-xl transition flex items-center justify-center gap-2"
                                        >
                                            {step5Loading ? (
                                                <span className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent" />
                                            ) : (
                                                <>
                                                    <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.888-.788-1.489-1.761-1.663-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" /></svg>
                                                    Join WhatsApp Community
                                                </>
                                            )}
                                        </button>
                                    </div>
                                )}
                                {step5Substep === 2 && (
                                    <div className="text-center space-y-6">
                                        <div className="bg-amber-50 text-amber-800 p-4 rounded-xl border border-amber-200">
                                            <h3 className="font-semibold text-lg">Did you join?</h3>
                                            <p className="text-sm mt-1">Please confirm that you have successfully joined the WhatsApp group to complete your profile.</p>
                                        </div>
                                        {step5Error && (
                                            <div className="p-3 bg-red-50 text-red-600 rounded-lg text-sm">{step5Error}</div>
                                        )}
                                        <div className="space-y-3">
                                            <button
                                                type="button"
                                                onClick={handleStep5Confirm}
                                                disabled={step5Loading || step5ConfirmCooldown > 0}
                                                className={`w-full font-bold py-3 px-4 rounded-xl transition flex items-center justify-center gap-2 ${step5ConfirmCooldown > 0 ? 'bg-gray-400 cursor-not-allowed text-white' : 'bg-brand-navy hover:bg-brand-navy-light text-white'}`}
                                            >
                                                {step5Loading ? (
                                                    <span className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent" />
                                                ) : (
                                                    <>
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                                        {step5ConfirmCooldown > 0 ? `Please wait ${step5ConfirmCooldown}s...` : 'Yes, I Joined!'}
                                                    </>
                                                )}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setStep5Substep(1)}
                                                disabled={step5Loading}
                                                className="w-full bg-white text-gray-600 border border-gray-300 hover:bg-gray-50 font-semibold py-3 px-4 rounded-xl transition"
                                            >
                                                No, I had an issue
                                            </button>
                                        </div>
                                    </div>
                                )}
                                {step5Substep === 3 && (
                                    <div className="text-center space-y-6">
                                        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                                            <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                        </div>
                                        <h2 className="text-2xl font-semibold text-gray-900">Profile complete!</h2>
                                        <p className="text-gray-600">{step5StatusMsg}</p>
                                        <button
                                            type="button"
                                            onClick={() => navigateAfterOnboarding()}
                                            className="w-full px-6 py-3 bg-brand-navy text-white rounded-lg font-bold hover:bg-brand-navy-light transition"
                                        >
                                            {sessionStorage.getItem('pending_apply_job') ? 'Continue to Application' : 'Go to Dashboard'}
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </AnimatedStep>
                </div>

                {/* Footer Navigation */}
                {currentStep < totalSteps && (
                    <div className="border-t border-gray-100 bg-gray-50/50 rounded-b-2xl mt-auto">
                        {/* Inline error banner — visible right next to the
                            buttons so users at the bottom of a long form
                            see why their click didn't advance, without
                            scrolling to the top. Includes a "Show me"
                            action that scrolls to the offending field. */}
                        {error && Object.keys(fieldErrors).length > 0 && (
                            <div className="px-8 pt-4">
                                <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
                                    <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                                    <div className="flex-1">
                                        <span className="font-medium">{error}</span>
                                        <button
                                            type="button"
                                            onClick={() => scrollToFirstError(fieldErrors)}
                                            className="ml-2 underline font-medium hover:text-red-900 cursor-pointer"
                                        >
                                            Show me
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                        <div className="px-8 py-5 flex justify-between items-center">
                            <div>
                                {currentStep > 1 ? (
                                    <button type="button" onClick={prevStep} className="px-6 py-2.5 bg-white border border-gray-200 text-gray-700 text-sm font-bold rounded-lg shadow-sm hover:bg-gray-50 transition cursor-pointer">Back</button>
                                ) : (
                                    <div />
                                )}
                            </div>
                            <div>
                                {currentStep < totalSteps - 1 ? (
                                    <button type="button" onClick={nextStep} className="px-8 py-2.5 bg-brand-navy text-white text-sm font-bold rounded-lg shadow-sm hover:bg-brand-navy-light transition cursor-pointer flex items-center">Continue</button>
                                ) : (
                                    <button type="button" onClick={handleSubmit} disabled={submitting} className="px-8 py-2.5 bg-brand-navy text-white text-sm font-bold rounded-lg shadow-sm hover:bg-brand-navy-light transition cursor-pointer flex items-center disabled:opacity-60 disabled:cursor-not-allowed">
                                        {submitting ? 'Submitting...' : 'Submit Profile'}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                )}

            </div>
        </div>
    );
}
