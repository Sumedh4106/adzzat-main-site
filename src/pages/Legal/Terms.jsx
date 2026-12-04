import LegalLayout, { H2, P, UL } from './LegalLayout';
import SEO from '../../components/SEO';

/**
 * Baseline Terms of Service for launch. Covers eligibility, acceptable
 * use, content licensing, disclaimers, liability cap, and governing
 * law. Same caveat as Privacy: this is launch-acceptable but the
 * founder should swap in lawyer-reviewed copy within 30 days. The
 * sections most worth lawyer attention are the liability cap (9) and
 * governing law / disputes (11), which are the levers in any actual
 * legal action.
 */
export default function Terms() {
    return (
        <LegalLayout title="Terms of Service" lastUpdated="2026-05-03">
            <SEO
                title="Terms of Service"
                description="The terms governing your use of Adzzat — eligibility, acceptable use, content rights, and liability."
                canonical="/terms"
            />
            <P>
                These Terms of Service ("Terms") govern your use of the
                Adzzat platform at adzzat.com (the "Service"), operated by
                Adzzat Inc. ("we", "us"). By creating an account or using
                the Service, you agree to these Terms.
            </P>

            <H2>1. Eligibility</H2>
            <P>
                You must be at least 18 years old to use the Service. By
                using it, you represent that you meet that requirement and
                that you have the legal capacity to enter into a contract.
            </P>

            <H2>2. Your account</H2>
            <P>
                You are responsible for maintaining the security of your
                account credentials and for all activity under your account.
                Notify us immediately at{' '}
                <a href="mailto:contact@adzzat.com" className="text-brand-navy hover:underline">
                    contact@adzzat.com
                </a>{' '}
                if you suspect unauthorised access. We are not liable for
                losses caused by unauthorised use of your account.
            </P>

            <H2>3. Acceptable use</H2>
            <P>You agree not to:</P>
            <UL>
                <li>Submit false information, impersonate another person,
                    or use a resume that isn't yours.</li>
                <li>Submit spam, mass-applied applications without intent,
                    or otherwise abuse the application flow.</li>
                <li>Attempt to scrape, reverse-engineer, or extract data
                    from the Service except via documented API.</li>
                <li>Upload malicious files, attempt to gain unauthorised
                    access to other accounts, or interfere with the
                    operation of the Service.</li>
                <li>Use the Service to discriminate against applicants or
                    job-seekers in violation of applicable law.</li>
                <li>Use the Service in any way that violates Indian law or
                    the laws of your jurisdiction.</li>
            </UL>

            <H2>4. Your content</H2>
            <P>
                You retain ownership of the resume, profile, and application
                content you upload. By uploading, you grant Adzzat a
                non-exclusive, worldwide, royalty-free licence to store,
                process, transmit, and display that content for the purpose
                of operating the Service — including parsing it with
                third-party LLM providers, sharing it with companies you
                apply to, and displaying it back to you.
            </P>
            <P>
                You represent that your content does not infringe third-party
                rights and that you have permission to share any third-party
                information it contains.
            </P>

            <H2>5. Job postings and external sites</H2>
            <P>
                Adzzat aggregates job postings from external companies. We
                do not employ those companies' applicants and we do not
                guarantee the accuracy, availability, or terms of the jobs
                listed. Some applications redirect you to the company's own
                application site, which has its own terms and privacy policy.
                We are not responsible for what happens after the redirect.
            </P>

            <H2>6. Identity verification and partner data sharing</H2>
            <P>
                Some roles on Adzzat require identity verification. If you
                apply to such a role, we collect a government photo ID, a
                proof-of-address document, a selfie, and the identity
                details you enter (legal name, date of birth, and
                residential address). Our team reviews these documents to
                verify your identity and address. We process this
                information under the Digital Personal Data Protection
                Act, 2023, with your consent, for the following purposes
                only: (a) verifying your identity and address; (b) sharing
                your verification result and identity details, including
                your name, date of birth, email, and residential address,
                with the hiring partner for the role you applied to, so
                the partner can rely on our verification instead of
                repeating it and can complete onboarding and payment
                setup on their side. Your identity documents themselves
                are never shared with any partner. You may withdraw
                consent or request deletion of your verification data at
                any time by contacting us; withdrawal does not affect
                sharing that occurred before it. We retain verification
                data only as long as needed for these purposes and
                applicable legal obligations.
            </P>

            <H2>7. Intellectual property</H2>
            <P>
                The Service, including its design, code, trademarks, logos,
                and content (excluding user-uploaded content), is owned by
                Adzzat or its licensors. You may not copy, modify,
                distribute, or create derivative works from the Service
                without our written permission.
            </P>

            <H2>8. Disclaimers</H2>
            <P>
                The Service is provided "as is" and "as available". We
                don't guarantee that it will be uninterrupted, error-free,
                or that the matches we surface will lead to interviews or
                offers. Adzzat makes no warranties, express or implied,
                regarding fitness for a particular purpose.
            </P>

            <H2>9. Limitation of liability</H2>
            <P>
                To the maximum extent permitted by law, Adzzat is not liable
                for indirect, incidental, special, consequential, or
                punitive damages arising from your use of the Service. Our
                total liability for any claim is capped at the greater of
                (a) the fees you paid us in the 12 months before the claim,
                or (b) ₹1000.
            </P>

            <H2>10. Termination</H2>
            <P>
                You may close your account at any time from the Profile
                settings or by emailing us. We may suspend or terminate
                your account for violations of these Terms, suspected
                fraud, or extended inactivity. On termination, sections of
                these Terms that by their nature should survive
                (intellectual property, disclaimers, liability, governing
                law) continue to apply.
            </P>

            <H2>11. Governing law</H2>
            <P>
                These Terms are governed by the laws of India, without
                regard to conflict-of-law principles. Disputes are subject
                to the exclusive jurisdiction of the courts in Bengaluru,
                Karnataka, India.
            </P>

            <H2>12. Changes to these Terms</H2>
            <P>
                We may update these Terms from time to time. Material
                changes will be communicated by email or in-app notice at
                least 7 days before they take effect. Continued use after
                that date constitutes acceptance.
            </P>

            <H2>13. Contact</H2>
            <P>
                Questions about these Terms? Email{' '}
                <a href="mailto:contact@adzzat.com" className="text-brand-navy hover:underline">
                    contact@adzzat.com
                </a>
                .
            </P>
        </LegalLayout>
    );
}
