/**
 * Shared dataset-marketplace copy.
 *
 * Two surfaces state the same facts — the landing-page teaser section and
 * the /datasets page — so the modality list and the third-party-provider
 * disclaimer live here. Duplicating the strings is how the two surfaces
 * drift apart (and the disclaimer is the one line we cannot afford to
 * have on only one of them).
 *
 * Custom/bespoke data collection is a different business (Adzzat Labs);
 * the outbound link is part of the disclaimer, not a nav item.
 */

export const DATASET_MODALITIES = Object.freeze([
    'Text',
    'Image',
    'Video',
    'Audio',
    'Speech',
    'Multimodal',
    'Robotics',
]);

export const DATASET_HEADLINE = 'Off-the-shelf datasets aggregated from across the ecosystem';

export const DATASET_SUBHEAD = 'Browse thousands of datasets from providers worldwide.';

export const DATASET_PROVIDER_NOTE = 'Data provided by third-party providers.';

export const ADZZAT_LABS_URL = 'https://adzzatlabs.com';
