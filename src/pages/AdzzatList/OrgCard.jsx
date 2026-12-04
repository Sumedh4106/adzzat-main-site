import { useState } from 'react';
import { CARD_PREVIEW_COUNT, assetCta, categoryConfig, claimMailto, displayHost, safeExternalUrl } from '../../lib/adzzatList';
import { ActionLink, Detail, ExternalLink, Tag } from './ListPrimitives';

/**
 * One organisation, appearing once, with only its matching assets listed
 * underneath (sections 5–8 of the brief). Public-facing info stays small:
 * name, three tags, N matching assets, the first five, "+N more".
 *
 * @param {{org: object, assets: object[], category: string, onOutbound: (kind: string, name: string) => void}} props
 */
export default function OrgCard({ org, assets, category, onOutbound }) {
    const [showAll, setShowAll] = useState(false);
    const cat = categoryConfig(category);
    const shown = showAll ? assets : assets.slice(0, CARD_PREVIEW_COUNT);
    const hidden = assets.length - shown.length;
    const website = safeExternalUrl(org.website);
    const countLabel = `${assets.length} ${assets.length === 1 ? cat.singular : cat.plural}`;

    return (
        <article className="rounded-2xl border border-line bg-white shadow-soft" data-testid={`org-${org.id}`}>
            <header className="flex flex-wrap items-start justify-between gap-3 px-6 pt-5 pb-4">
                <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold tracking-tight text-ink">
                        {website ? (
                            <ExternalLink href={website} onClick={() => onOutbound('website', org.name)} className="!text-ink hover:!text-match-strong">
                                {org.name}
                            </ExternalLink>
                        ) : org.name}
                        {org.status === 'Acquired' && (
                            <span className="ml-2 align-middle inline-flex items-center rounded-full bg-canvas-2 px-2 py-0.5 text-[11px] font-bold text-text-3">Acquired</span>
                        )}
                    </h3>
                    <p className="mt-1 text-xs text-text-2">
                        {org.tags?.length ? org.tags.join(' · ') : (displayHost(website) || '')}
                        {org.teamSize && <span className="text-text-3"> · {org.teamSize} people</span>}
                    </p>
                    {org.people?.length > 0 && (
                        <p className="mt-1 flex flex-wrap gap-x-2 text-xs text-text-3">
                            {org.people.slice(0, 6).map((person) => {
                                const x = safeExternalUrl(person.x);
                                return x ? (
                                    <a key={person.name} href={x} target="_blank" rel="noopener noreferrer" onClick={() => onOutbound('person', org.name)} className="font-semibold text-text-2 hover:text-match-strong transition-colors">
                                        {person.name}
                                    </a>
                                ) : <span key={person.name}>{person.name}</span>;
                            })}
                        </p>
                    )}
                </div>
                <p className="text-xs font-semibold text-text-3 tabular-nums whitespace-nowrap">{countLabel}</p>
            </header>

            <ul className="border-t border-line">
                {shown.map((asset) => (
                    <AssetRow key={asset.id} asset={asset} onOutbound={onOutbound} />
                ))}
            </ul>

            <footer className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line bg-canvas/40 px-6 py-3.5 text-xs font-bold">
                {hidden > 0 && (
                    <button type="button" onClick={() => setShowAll(true)} className="text-brand-navy hover:text-match-strong cursor-pointer">
                        +{hidden} more · View all
                    </button>
                )}
                {showAll && assets.length > CARD_PREVIEW_COUNT && (
                    <button type="button" onClick={() => setShowAll(false)} className="text-text-2 hover:text-ink cursor-pointer">
                        Show fewer
                    </button>
                )}
                {website && (
                    <ExternalLink href={website} onClick={() => onOutbound('visit', org.name)}>Visit</ExternalLink>
                )}
                <a
                    href={claimMailto(org)}
                    onClick={() => onOutbound('claim', org.name)}
                    className="ml-auto text-text-3 hover:text-ink transition-colors"
                >
                    Claim this listing →
                </a>
            </footer>
        </article>
    );
}

/** One asset line: name, compact meta, optional details, one CTA. */
function AssetRow({ asset, onOutbound }) {
    const [open, setOpen] = useState(false);
    const cta = assetCta(asset);
    const d = asset.detail || {};
    const meta = [
        asset.modalities?.slice(0, 2).join(', '),
        d.size,
        d.task,
        d.scale,
    ].filter(Boolean).slice(0, 2).join(' · ');
    const hasDetails = Boolean(asset.description || d.verifier || d.results || d.license || d.publicPricing || d.interface || d.languages?.length);

    return (
        <li className="border-b border-line last:border-b-0">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-3.5">
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold text-ink">{asset.name}</span>
                        {asset.types?.slice(0, 1).map((t) => <Tag key={t}>{t}</Tag>)}
                    </div>
                    {(meta || hasDetails) && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-text-3">
                            {meta && <span>{meta}</span>}
                            {hasDetails && (
                                <button
                                    type="button"
                                    onClick={() => setOpen((o) => !o)}
                                    aria-expanded={open}
                                    className="font-bold text-text-2 hover:text-ink cursor-pointer"
                                >
                                    {open ? 'Hide details' : 'Details'}
                                </button>
                            )}
                        </div>
                    )}
                </div>
                {cta ? (
                    <ActionLink
                        href={cta.href}
                        primary={cta.kind === 'view'}
                        external={cta.external}
                        onClick={() => onOutbound(cta.kind, asset.name)}
                    >
                        {cta.label}
                    </ActionLink>
                ) : (
                    <span className="text-[11px] font-semibold text-text-3">Access unverified</span>
                )}
            </div>
            {open && (
                <dl className="grid gap-x-8 gap-y-3 bg-canvas/60 px-6 py-4 sm:grid-cols-2 lg:grid-cols-3">
                    {asset.description && <div className="sm:col-span-2 lg:col-span-3"><Detail label="Description">{asset.description}</Detail></div>}
                    <Detail label="Domain">{asset.domains?.length ? asset.domains.join(', ') : null}</Detail>
                    <Detail label="Modality">{asset.modalities?.length ? asset.modalities.join(', ') : null}</Detail>
                    <Detail label="Access">{asset.access?.length ? asset.access.join(', ') : null}</Detail>
                    <Detail label="Task / horizon">{d.task}</Detail>
                    <Detail label="Interface">{d.interface}</Detail>
                    <Detail label="Verifier / reward">{d.verifier}</Detail>
                    <Detail label="Public scale">{d.scale}</Detail>
                    <Detail label="Public results">{d.results}</Detail>
                    <Detail label="Geography / language">{[d.geography, d.languages?.join(', ')].filter(Boolean).join(' · ') || null}</Detail>
                    <Detail label="Size">{d.size}</Detail>
                    <Detail label="Raw / annotated">{d.rawAnnotated}</Detail>
                    <Detail label="Licence / rights">{d.license}</Detail>
                    <Detail label="Public pricing">{d.publicPricing}</Detail>
                    <Detail label="Commercial availability">{d.commercial}</Detail>
                    <Detail label="Open source / public data">{d.openSource}</Detail>
                    <Detail label="Expert validation">{d.expertValidation}</Detail>
                    <Detail label="Lifecycle">{d.lifecycle}</Detail>
                    <Detail label="Public source">
                        {asset.sourceUrl && <ExternalLink href={asset.sourceUrl} onClick={() => onOutbound('source', asset.name)}>{displayHost(asset.sourceUrl)}</ExternalLink>}
                    </Detail>
                    <Detail label="Last verified">{asset.lastVerified}</Detail>
                </dl>
            )}
        </li>
    );
}
