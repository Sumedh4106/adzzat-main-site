import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import BlogEditorModal from './BlogEditorModal';

// The editor imports the blog API for image upload (not called on mount).
vi.mock('../../api/blog', () => ({ adminUploadBlogImage: vi.fn() }));

function renderEditor(props = {}) {
  return render(
    <BlogEditorModal
      blog={null}
      onSave={() => {}}
      onClose={() => {}}
      saving={false}
      adminKey="k"
      {...props}
    />,
  );
}

describe('BlogEditorModal — dialog a11y', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders as a labelled modal dialog and focuses the title input', () => {
    renderEditor();
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'blog-editor-title');
    expect(document.activeElement).toBe(screen.getByLabelText(/title/i));
  });

  it('closes on Escape', () => {
    const onClose = vi.fn();
    renderEditor({ onClose });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('BlogEditorModal — imported metadata is clamped to backend limits', () => {
  beforeEach(() => vi.clearAllMocks());

  it('clamps an over-long imported title/summary before sending to onSave', async () => {
    const onSave = vi.fn();
    const { container } = render(
      <BlogEditorModal blog={null} onSave={onSave} onClose={() => {}} saving={false} adminKey="k" />,
    );

    const md = `---\ntitle: ${'T'.repeat(400)}\nsummary: ${'x'.repeat(400)}\n---\n\n# Body\n\nReal content here.`;
    const file = new File([md], 'post.md', { type: 'text/markdown' });
    const importInput = container.querySelector('input[accept*=".mdx"]');

    fireEvent.change(importInput, { target: { files: [file] } });
    // Wait for the async file.text() import to populate state.
    await screen.findByDisplayValue(/^T{300}$/);

    fireEvent.click(screen.getByRole('button', { name: /save draft/i }));

    expect(onSave).toHaveBeenCalledTimes(1);
    const [payload] = onSave.mock.calls[0];
    expect(payload.title.length).toBe(300);
    expect(payload.summary.length).toBe(300);
  });
});
