import { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { slugify, normalizeTagList } from '../../lib/blog/slug';
import { parseFrontmatter } from '../../lib/blog/frontmatter';
import { readingTime } from '../../lib/blog/readingTime';
import { renderMarkdown } from '../../lib/blog/renderMarkdown';
import { adminUploadBlogImage } from '../../api/blog';

const FIELD_CLS =
  'w-full px-3 py-2 rounded-lg border border-line focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm';

function emptyForm() {
  return {
    title: '',
    slug: '',
    summary: '',
    authorName: 'Adzzat Team',
    coverImageUrl: '',
    tagsInput: '',
    bodyMd: '',
  };
}

function fromBlog(blog) {
  if (!blog) return emptyForm();
  return {
    title: blog.title || '',
    slug: blog.slug || '',
    summary: blog.summary || '',
    authorName: blog.authorName || 'Adzzat Team',
    coverImageUrl: blog.coverImageUrl || '',
    tagsInput: Array.isArray(blog.tags) ? blog.tags.join(', ') : '',
    bodyMd: blog.bodyMd || '',
  };
}

// Mirror the backend's limits so saves/publishes never 400 on metadata.
const MAX_TAGS = 5;
const MAX_SUMMARY = 300;
const MAX_TITLE = 300;

const parseTags = (input) => normalizeTagList(input, MAX_TAGS);

/**
 * Full-screen blog authoring surface. Supports:
 *  - title with auto-slug (slug stays editable; on edit the slug is locked to
 *    preserve the public URL)
 *  - cover image upload + inline image upload (inserted at the cursor)
 *  - .md / .mdx import with YAML frontmatter prefill
 *  - split markdown editor + live preview
 *  - save as draft, or save & publish
 */
export default function BlogEditorModal({ blog, onSave, onClose, saving, adminKey }) {
  const isEdit = !!blog;
  const [form, setForm] = useState(() => fromBlog(blog));
  // On a brand-new post the slug auto-follows the title until the admin edits
  // it; on edit the slug is locked (changing it would break the live URL).
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [coverUploading, setCoverUploading] = useState(false);
  const [inlineUploading, setInlineUploading] = useState(false);
  const [importError, setImportError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const bodyRef = useRef(null);
  const dialogRef = useRef(null);
  const titleRef = useRef(null);

  // Dialog a11y: focus the title on open, close on Escape, trap Tab focus, and
  // restore focus to the trigger on close.
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    titleRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [onClose]);

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleTitle = (value) => {
    setForm((prev) => ({
      ...prev,
      title: value,
      slug: slugTouched ? prev.slug : slugify(value),
    }));
  };

  const previewHtml = useMemo(() => renderMarkdown(form.bodyMd), [form.bodyMd]);
  const rt = useMemo(() => readingTime(form.bodyMd), [form.bodyMd]);

  const tags = useMemo(() => parseTags(form.tagsInput), [form.tagsInput]);

  // ── .md / .mdx import — prefill from frontmatter, body from content ──
  const handleImportFile = async (e) => {
    setImportError('');
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-importing the same file
    if (!file) return;
    if (!/\.(md|mdx|markdown|txt)$/i.test(file.name)) {
      setImportError('Please choose a .md or .mdx file.');
      return;
    }
    try {
      const raw = await file.text();
      const { data, content } = parseFrontmatter(raw);
      // Frontmatter is assigned programmatically, bypassing the inputs'
      // maxLength — clamp to the backend limits so an over-long imported
      // title/summary can't slip through and 400 on save.
      const fmTitle = (data.title || '').slice(0, MAX_TITLE);
      const fmSummary = (data.summary || data.description || data.excerpt || '').slice(0, MAX_SUMMARY);
      const fmCover = data.cover || data.coverImage || data.image || data.coverImageUrl || '';
      const fmAuthor = data.author || data.authorName || '';
      const fmTags = Array.isArray(data.tags)
        ? data.tags
        : typeof data.tags === 'string'
          ? parseTags(data.tags)
          : [];
      setForm((prev) => ({
        ...prev,
        title: fmTitle || prev.title,
        slug: slugTouched ? prev.slug : slugify(fmTitle || prev.title),
        summary: fmSummary || prev.summary,
        coverImageUrl: fmCover || prev.coverImageUrl,
        authorName: fmAuthor || prev.authorName,
        tagsInput: fmTags.length ? fmTags.join(', ') : prev.tagsInput,
        bodyMd: content || prev.bodyMd,
      }));
    } catch {
      setImportError('Could not read that file.');
    }
  };

  const uploadImage = useCallback(
    async (file) => {
      const { url } = await adminUploadBlogImage(adminKey, file);
      return url;
    },
    [adminKey],
  );

  const handleCoverUpload = async (e) => {
    setUploadError('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCoverUploading(true);
    try {
      const url = await uploadImage(file);
      set('coverImageUrl', url);
    } catch {
      setUploadError('Cover image upload failed.');
    } finally {
      setCoverUploading(false);
    }
  };

  // Insert an uploaded image as markdown at the cursor position in the body.
  const handleInlineUpload = async (e) => {
    setUploadError('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    // Capture the cursor position BEFORE the (potentially 30s) upload so the
    // snippet lands where the user clicked insert, not wherever the caret
    // happens to be when the upload resolves.
    const el = bodyRef.current;
    const pos = el ? el.selectionStart : null;
    setInlineUploading(true);
    try {
      const url = await uploadImage(file);
      // Strip markdown-significant chars from the alt text so a crafted
      // filename can't corrupt the image/link syntax in the stored body.
      const alt = file.name.replace(/\.[^.]+$/, '').replace(/[[\]()]/g, '');
      const snippet = `\n\n![${alt}](${url})\n\n`;
      setForm((prev) => {
        const at = pos ?? prev.bodyMd.length;
        return { ...prev, bodyMd: prev.bodyMd.slice(0, at) + snippet + prev.bodyMd.slice(at) };
      });
    } catch {
      setUploadError('Image upload failed.');
    } finally {
      setInlineUploading(false);
    }
  };

  // Clamp title/summary to the backend limits at the single send choke point,
  // so values set programmatically (e.g. .md/.mdx frontmatter import, which
  // bypasses the inputs' maxLength) can never produce a 400 on save.
  const buildPayload = () => ({
    title: form.title.trim().slice(0, MAX_TITLE),
    slug: form.slug.trim(),
    summary: form.summary.trim().slice(0, MAX_SUMMARY),
    authorName: form.authorName.trim() || 'Adzzat Team',
    coverImageUrl: form.coverImageUrl.trim(),
    bodyMd: form.bodyMd,
    tags,
  });

  const isValid = form.title.trim().length > 0 && form.bodyMd.trim().length > 0;

  const submit = (publish) => {
    if (!isValid || saving) return;
    onSave(buildPayload(), { publish });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/40 backdrop-blur-sm p-3 sm:p-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="blog-editor-title"
        className="bg-white rounded-2xl shadow-xl w-full max-w-6xl flex flex-col overflow-hidden border border-line"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-line shrink-0">
          <div>
            <h2 id="blog-editor-title" className="text-lg font-bold text-ink font-display">{isEdit ? 'Edit post' : 'New post'}</h2>
            <p className="text-xs text-text-2 mt-0.5">
              {form.slug ? (
                <>Lives at <span className="font-mono text-text-2">/blogs/{form.slug}</span></>
              ) : (
                'Slug is generated from the title'
              )}
              {' · '}
              {rt.text}
            </p>
          </div>
          <button onClick={onClose} className="text-text-3 hover:text-ink p-1" aria-label="Close editor">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body — scrollable */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {(importError || uploadError) && (
            <div className="p-3 bg-red-50 border border-red-100 text-red-700 rounded-lg text-sm">
              {importError || uploadError}
            </div>
          )}

          {/* Meta grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label htmlFor="blog-title" className="block text-xs font-medium text-text-2 mb-1">Title *</label>
              <input
                id="blog-title"
                ref={titleRef}
                type="text"
                value={form.title}
                onChange={(e) => handleTitle(e.target.value)}
                className={FIELD_CLS}
                maxLength={300}
                placeholder="How we evaluate AI training data quality"
              />
            </div>
            <div>
              <label htmlFor="blog-author" className="block text-xs font-medium text-text-2 mb-1">Author</label>
              <input
                id="blog-author"
                type="text"
                value={form.authorName}
                onChange={(e) => set('authorName', e.target.value)}
                className={FIELD_CLS}
                placeholder="Adzzat Team"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-text-2 mb-1">
                Slug {isEdit && <span className="text-text-3">(locked — preserves the live URL)</span>}
              </label>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => { setSlugTouched(true); set('slug', slugify(e.target.value)); }}
                className={`${FIELD_CLS} font-mono ${isEdit ? 'bg-canvas text-text-2' : ''}`}
                placeholder="auto-generated-from-title"
                readOnly={isEdit}
              />
            </div>
            <div>
              <label htmlFor="blog-tags" className="block text-xs font-medium text-text-2 mb-1">
                Tags <span className="text-text-3">(comma-separated · up to {MAX_TAGS}, lowercased)</span>
              </label>
              <input
                id="blog-tags"
                type="text"
                value={form.tagsInput}
                onChange={(e) => set('tagsInput', e.target.value)}
                className={FIELD_CLS}
                placeholder="ai, rlhf, data-quality"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="blog-summary" className="block text-xs font-medium text-text-2">Summary <span className="text-text-3">(shown on cards & search)</span></label>
              <span className={`text-[11px] ${form.summary.length >= MAX_SUMMARY ? 'text-warn' : 'text-text-3'}`}>{form.summary.length}/{MAX_SUMMARY}</span>
            </div>
            <textarea
              id="blog-summary"
              value={form.summary}
              onChange={(e) => set('summary', e.target.value)}
              className={`${FIELD_CLS} resize-none`}
              rows={2}
              maxLength={MAX_SUMMARY}
              placeholder="A one or two sentence hook that makes people want to read."
            />
          </div>

          {/* Cover image */}
          <div>
            <span className="block text-xs font-medium text-text-2 mb-1">Cover image</span>
            <div className="flex items-center gap-3 flex-wrap">
              {form.coverImageUrl ? (
                <img
                  src={form.coverImageUrl}
                  alt="Cover preview"
                  className="h-20 w-32 rounded-lg object-cover border border-line bg-canvas"
                  onError={(e) => { e.currentTarget.style.opacity = '0.3'; }}
                />
              ) : (
                <div className="h-20 w-32 rounded-lg border border-dashed border-line bg-canvas grid place-items-center text-[11px] text-text-3">No cover</div>
              )}
              <div className="flex flex-col gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line text-xs font-medium text-ink hover:bg-canvas cursor-pointer transition">
                  {coverUploading ? 'Uploading…' : 'Upload cover'}
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={handleCoverUpload} disabled={coverUploading} />
                </label>
                {form.coverImageUrl && (
                  <button type="button" onClick={() => set('coverImageUrl', '')} className="text-[11px] text-red-600 hover:underline text-left">Remove cover</button>
                )}
              </div>
            </div>
          </div>

          {/* Body toolbar */}
          <div className="flex items-center justify-between gap-2 flex-wrap border-t border-line pt-4">
            <label htmlFor="blog-body" className="block text-xs font-medium text-text-2">Body (Markdown) *</label>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-line text-xs font-medium text-ink hover:bg-canvas cursor-pointer transition">
                Import .md / .mdx
                <input type="file" accept=".md,.mdx,.markdown,.txt,text/markdown" className="sr-only" onChange={handleImportFile} />
              </label>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-line text-xs font-medium text-ink hover:bg-canvas cursor-pointer transition">
                {inlineUploading ? 'Uploading…' : 'Insert image'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={handleInlineUpload} disabled={inlineUploading} />
              </label>
            </div>
          </div>

          {/* Split editor / preview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <textarea
              id="blog-body"
              ref={bodyRef}
              value={form.bodyMd}
              onChange={(e) => set('bodyMd', e.target.value)}
              className="w-full h-[50vh] px-3 py-2 rounded-lg border border-line focus:border-brand-navy focus:ring-2 focus:ring-brand-navy/20 outline-none text-sm font-mono leading-relaxed resize-none"
              placeholder={'# Heading\n\nWrite your post in Markdown.\n\n- Bullet points\n- **Bold** and _italic_\n\n```js\ncode blocks too\n```'}
              spellCheck
            />
            <div className="h-[50vh] overflow-y-auto rounded-lg border border-line bg-white px-4 py-3">
              {previewHtml ? (
                <article className="blog-prose" dangerouslySetInnerHTML={{ __html: previewHtml }} />
              ) : (
                <p className="text-sm text-text-3 italic">Live preview appears here as you type.</p>
              )}
            </div>
          </div>

          {tags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {tags.map((t) => (
                <span key={t} className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-match-soft text-match-ink border border-match/20">{t}</span>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-line shrink-0 bg-canvas/50">
          <span className="text-xs text-text-3">
            {isEdit ? 'Editing — “Save & publish” pushes it live immediately.' : 'New posts save as a draft unless you publish.'}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-text-2 hover:text-ink transition">Cancel</button>
            <button
              type="button"
              onClick={() => submit(false)}
              disabled={!isValid || saving}
              className="px-4 py-2 rounded-lg border border-line text-sm font-semibold text-ink hover:bg-white transition disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save draft'}
            </button>
            <button
              type="button"
              onClick={() => submit(true)}
              disabled={!isValid || saving}
              className="px-5 py-2 rounded-lg bg-match-ink text-white text-sm font-semibold hover:opacity-90 transition disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save & publish'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
