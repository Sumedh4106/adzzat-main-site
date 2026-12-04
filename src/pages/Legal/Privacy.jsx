import LegalLayout, { H2, P, UL } from './LegalLayout';
import SEO from '../../components/SEO';
// Bump lastUpdated when policy text changes — see LegalLayout for
// the reason this is hand-managed rather than derived from git.

/**
 * Baseline privacy policy for launch. Covers the data Adzzat actually
 * collects, where it's stored (India region), and the user's rights
 * under DPDP 2023. This is a launch-acceptable starting point — the
 * founder should swap in lawyer-reviewed copy within 30 days of launch
 * (especially the "data we share" and "data retention" sections, which
 * are the most likely to attract regulatory scrutiny).
 */
export default function Privacy() {
    return (
        <LegalLayout title="Privacy Policy" lastUpdated="2026-05-04">
            <SEO
                title="Privacy Policy"
                description="How Adzzat collects, uses, stores, and shares your information — and the rights you have over your data."
                canonical="/privacy"
            />
            <P>
                This Privacy Policy describes how Adzzat Inc. ("Adzzat", "we",
                "us") collects, uses, and shares information when you use our
                job-aggregation platform at adzzat.com (the "Service"). By
                using the Service, you agree to the practices described here.
            </P>

            <H2>1. Information we collect</H2>
            <P>
                We collect information you provide directly, information that
                is generated when you use the Service, and information from
                third parties when you sign in via OAuth.
            </P>
            <UL>
                <li>
                    <strong>Account information.</strong> Email address, name,
                    OAuth provider identifier (Google or LinkedIn), profile
                    picture URL.
                </li>
                <li>
                    <strong>Resume and profile data.</strong> The PDF resume
                    you upload, the structured fields we extract from it
                    (skills, education, experience, location, contact details
                    you list), and any edits you make to your profile.
                </li>
                <li>
                    <strong>Job-application data.</strong> Jobs you save, the
                    applications you submit, the answers you provide in the
                    apply flow (work authorisation, availability, role-fit
                    questions).
                </li>
                <li>
                    <strong>Work-authorisation profile.</strong> Once you
                    complete the work-authorisation step on a job
                    application, the stable fields (date of birth, country,
                    state, city, postal code, work-from-different-country
                    flag) are saved to your profile so we can prefill them
                    on subsequent applications. Per-application compliance
                    data — your signature and legal acknowledgments — is
                    never persisted on this profile and is collected fresh
                    on every application. You can view or edit the profile
                    from the Profile page at any time.
                </li>
                <li>
                    <strong>Usage data.</strong> Pages you view, buttons you
                    click, search queries, filter selections, time of activity,
                    approximate device and browser. We use this for product
                    analytics through PostHog.
                </li>
                <li>
                    <strong>Error data.</strong> Stack traces and request
                    metadata from crashes, captured via Sentry to help us fix
                    bugs.
                </li>
            </UL>

            <H2>2. How we use information</H2>
            <UL>
                <li>To operate the Service: match you to relevant jobs, store
                    your resume, deliver your applications to companies.</li>
                <li>To personalise your experience: the "For You" feed scores
                    jobs against the skills, location, and history we have on
                    file.</li>
                <li>To communicate with you: send transactional emails (OTP
                    codes, password resets, application updates) and product
                    updates.</li>
                <li>To improve the Service: aggregate analytics on conversion
                    funnels, search queries, and drop-off points.</li>
                <li>To prevent abuse and fraud: rate-limit suspicious traffic,
                    detect duplicate accounts, comply with legal requests.</li>
            </UL>

            <H2>3. How we share information</H2>
            <UL>
                <li>
                    <strong>With companies you apply to.</strong> When you
                    submit an application, we share your name, email, resume,
                    and the answers you provided in the apply flow with the
                    posting company. Once shared, that company processes your
                    data under their own privacy policy.
                </li>
                <li>
                    <strong>With hiring partners, for verified roles.</strong>{' '}
                    Some roles require identity verification. If you complete
                    it and consent, we share your verification result and the
                    identity details our team verified, including your legal
                    name, date of birth, email, and residential address, with
                    the hiring partner for that role, so the partner can rely
                    on our verification and complete onboarding and payment
                    setup on their side. Your identity documents themselves
                    (ID, proof of address, selfie) are never shared with any
                    partner. See the Terms of Service, section 6, for the
                    full description of this processing.
                </li>
                <li>
                    <strong>With service providers.</strong> Hosting
                    (Microsoft Azure, India region), email delivery, error
                    tracking (Sentry), product analytics (PostHog, EU region),
                    LLM-based resume parsing (Microsoft Azure OpenAI). Each
                    provider has access only to what is necessary for their
                    role and is bound by contract to protect your data.
                </li>
                <li>
                    <strong>For legal compliance.</strong> If required by law,
                    court order, or to protect rights, property, or safety.
                </li>
                <li>
                    <strong>We do not sell your personal information.</strong>
                </li>
            </UL>

            <H2>4. Where data is stored</H2>
            <P>
                Adzzat stores user data in Microsoft Azure data centres in the
                India region (Central India and South India). Resume PDFs are
                stored in Azure Blob Storage; the relational database is Azure
                Database for PostgreSQL. Product analytics events flow to
                PostHog Cloud (EU region).
            </P>
            <P>
                If you access the Service from outside India, your data is
                transferred to and stored in India. By using the Service from
                outside India, you consent to that transfer.
            </P>

            <H2>5. Data retention</H2>
            <P>
                We retain account data for as long as your account is active.
                Application submissions are retained indefinitely as part of
                your application history (you can delete your account to
                purge them). Aggregated, anonymised analytics may be retained
                longer for trend analysis.
            </P>

            <H2>6. Your rights</H2>
            <P>
                Under the Digital Personal Data Protection Act 2023 (India)
                and applicable foreign laws, you have the right to access,
                correct, or delete the personal data we hold about you. You
                can exercise these rights by emailing{' '}
                <a href="mailto:contact@adzzat.com" className="text-brand-navy hover:underline">
                    contact@adzzat.com
                </a>
                . We will respond within 30 days.
            </P>
            <P>
                You can also delete your account at any time from the Profile
                settings. Account deletion removes your profile, resume, and
                personal data from our active systems within 30 days, subject
                to legal retention requirements.
            </P>

            <H2>7. Cookies and tracking</H2>
            <P>
                We use first-party cookies for authentication and to remember
                your preferences. We use PostHog for product analytics, which
                sets cookies in your browser to identify your session.
                Analytics events are routed through a same-origin reverse
                proxy on adzzat.com, which means common ad-blockers will not
                stop them. You can opt out of analytics by enabling Do Not
                Track in your browser, which we honour.
            </P>

            <H2>8. Children's data</H2>
            <P>
                Adzzat is not intended for users under 18. We require a
                date of birth at signup and reject accounts under that age.
                If you believe a child has provided data, contact us and we
                will delete it.
            </P>

            <H2>9. Security</H2>
            <P>
                We use HTTPS for all data in transit, encrypt data at rest in
                Azure, hash passwords with bcrypt, and follow security best
                practices for OAuth and session management. No system is
                perfectly secure; if you believe your account has been
                compromised, contact us immediately.
            </P>

            <H2>10. Changes to this policy</H2>
            <P>
                We may update this policy from time to time. Material changes
                will be communicated by email or in-app notice at least 7
                days before they take effect. Continued use of the Service
                after changes take effect constitutes acceptance.
            </P>

            <H2>11. Contact</H2>
            <P>
                For privacy questions, complaints, or rights requests, email{' '}
                <a href="mailto:contact@adzzat.com" className="text-brand-navy hover:underline">
                    contact@adzzat.com
                </a>
                .
            </P>
        </LegalLayout>
    );
}
