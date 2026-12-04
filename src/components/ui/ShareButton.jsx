import { useToast } from '@/components/ui/toast';
import { buildShareUrl, copyToClipboard } from '../../lib/share';

const SHARE_ICON = (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
        />
    </svg>
);

/**
 * Copy-to-clipboard share button with toast feedback.
 *
 * `variant="icon"` renders a small square icon button — use on job cards.
 * `variant="primary"` renders a pill-shaped button with label — use next to
 * Apply on the detail page. Both paths go through the same clipboard util
 * and share the same URL format (backend `/share/jobs/:id?ref=share`), so
 * LinkedIn/WhatsApp previews resolve identically regardless of the button.
 */
export default function ShareButton({ jobId, variant = 'icon', className = '', stopPropagation = true }) {
    const toast = useToast();

    const handleClick = async (e) => {
        if (stopPropagation) {
            e.stopPropagation();
            e.preventDefault();
        }
        const url = buildShareUrl(jobId);
        const ok = await copyToClipboard(url);
        if (ok) {
            toast.success('Link copied — paste to share');
        } else {
            toast.error(`Couldn't copy — please copy manually: ${url}`);
        }
    };

    if (variant === 'primary') {
        return (
            <button
                type="button"
                onClick={handleClick}
                aria-label="Copy share link"
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition cursor-pointer ${className}`}
            >
                {SHARE_ICON}
                Share
            </button>
        );
    }

    return (
        <button
            type="button"
            onClick={handleClick}
            aria-label="Copy share link"
            title="Copy share link"
            className={`inline-flex items-center justify-center w-8 h-8 rounded-lg text-gray-400 hover:text-brand-navy hover:bg-brand-navy/10 transition cursor-pointer ${className}`}
        >
            {SHARE_ICON}
        </button>
    );
}
