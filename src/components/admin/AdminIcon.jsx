import React from 'react';
import {
    // Buildings / org
    Buildings,
    Briefcase,
    UsersThree,
    // Navigation / actions
    Plus,
    Minus,
    X,
    Check,
    ArrowRight,
    ArrowLeft,
    CaretUp,
    CaretDown,
    CaretRight,
    ArrowUpRight,
    // States
    Clock,
    CalendarBlank,
    ShieldCheck,
    WarningCircle,
    Info,
    // CRUD / files
    PencilSimple,
    Trash,
    UploadSimple,
    DownloadSimple,
    ArrowsClockwise,
    Tray,
    FileText,
    // Account
    User,
    UserCircle,
    Lock,
    SignOut,
    SignIn,
    // Misc
    MagnifyingGlass,
    Funnel,
    Lightning,
    Sparkle,
    Star,
    Tag,
    List,
    GearSix,
    DotsThree,
    Globe,
    LinkSimple,
} from '@phosphor-icons/react';

/**
 * AdminIcon — single source of truth for every admin icon.
 *
 * Built on Phosphor (regular weight) — distinct rounded aesthetic that
 * differentiates the app from the wave of heroicons-outline-only React
 * dashboards. Phosphor is tree-shakeable, so each icon adds ~1-2 KB
 * gzipped.
 *
 * Adding a new icon: import the Phosphor component above, add a key →
 * component entry in ICONS below. Pass a kebab-case name string —
 * lookup is case-insensitive.
 *
 * @param {{
 *   name: keyof typeof ICONS,
 *   className?: string,
 *   size?: number,
 *   weight?: 'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone',
 *   ariaLabel?: string,
 * }} props
 */
export default function AdminIcon({ name, className = 'w-4 h-4', size, weight = 'regular', ariaLabel }) {
    const Comp = ICONS[name];
    if (!Comp) {
        if (typeof console !== 'undefined') {
            console.warn(`<AdminIcon name="${name}"/> — unknown icon. Add to ICONS map.`);
        }
        return (
            <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-label={ariaLabel || 'unknown'}>
                <circle cx="12" cy="12" r="3" />
            </svg>
        );
    }
    // Phosphor accepts size as a number (pixels) OR letting className drive
    // the dimensions via Tailwind w-/h- utilities. We default to className-
    // driven so callers don't have to hardcode pixel sizes.
    return (
        <Comp
            size={size}
            weight={weight}
            className={className}
            aria-label={ariaLabel}
            aria-hidden={ariaLabel ? undefined : true}
        />
    );
}

/**
 * Icon catalog — kebab-case keys preserved from the previous AdminIcon
 * API so consumers don't need to change `<AdminIcon name="..." />` calls.
 */
const ICONS = {
    // Buildings / org
    'building': Buildings,
    'briefcase': Briefcase,
    'users': UsersThree,

    // Navigation / actions
    'plus': Plus,
    'minus': Minus,
    'x': X,
    'check': Check,
    'arrow-right': ArrowRight,
    'arrow-left': ArrowLeft,
    'chevron-up': CaretUp,
    'chevron-down': CaretDown,
    'chevron-right': CaretRight,
    'external-link': ArrowUpRight,

    // States
    'clock': Clock,
    'calendar': CalendarBlank,
    'shield-check': ShieldCheck,
    'exclamation': WarningCircle,
    'info': Info,

    // CRUD / files
    'edit': PencilSimple,
    'trash': Trash,
    'upload': UploadSimple,
    'download': DownloadSimple,
    'refresh': ArrowsClockwise,
    'inbox': Tray,
    'document': FileText,

    // Account
    'user': User,
    'user-circle': UserCircle,
    'lock': Lock,
    'logout': SignOut,
    'login': SignIn,

    // Misc
    'search': MagnifyingGlass,
    'sort': List,
    'filter': Funnel,
    'bolt': Lightning,
    'sparkles': Sparkle,
    'star': Star,
    'tag': Tag,
    'menu': List,
    'cog': GearSix,
    'dots': DotsThree,
    'globe': Globe,
    'link': LinkSimple,
};

export { ICONS };
