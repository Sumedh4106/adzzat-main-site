import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router';
import {
  adminListBlogs,
  adminGetBlog,
  adminCreateBlog,
  adminUpdateBlog,
  adminDeleteBlog,
  adminPublishBlog,
  adminUnpublishBlog,
} from '../../api/blog';
import { useToast } from '@/components/ui/toast';
import {
  AdminShell,
  AdminPageHeader,
  AdminAuthGate,
  AdminStatusBadge,
  AdminStatsBar,
  AdminSearchBar,
  AdminEmptyState,
  AdminToolbarButton,
  AdminTable,
  AdminTH,
  AdminTR,
  AdminTD,
  AdminIcon,
  adminConfirm,
  useAdminAuth,
} from '../../components/admin';
import { formatAdminError, formatAdminDate, isUnauthorized } from '../../lib/admin';
import BlogEditorModal from './BlogEditorModal';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Drafts' },
];

export default function AdminBlogs() {
  const navigate = useNavigate();
  const toast = useToast();
  const { adminKey, setKey, signOut, handleApiError } = useAdminAuth();
  const isAuthenticated = !!adminKey;

  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [showEditor, setShowEditor] = useState(false);
  const [editingBlog, setEditingBlog] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchBlogs = useCallback(async () => {
    if (!adminKey) return;
    setLoading(true);
    try {
      const data = await adminListBlogs(adminKey);
      setBlogs(Array.isArray(data) ? data : data.blogs || []);
      setError(null);
    } catch (err) {
      if (isUnauthorized(err)) {
        handleApiError(err);
        setError('Session expired. Please log in again.');
        return;
      }
      setError('Failed to fetch posts.');
    } finally {
      setLoading(false);
    }
  }, [adminKey, handleApiError]);

  useEffect(() => {
    if (isAuthenticated) fetchBlogs();
  }, [isAuthenticated, fetchBlogs]);

  const visibleBlogs = useMemo(() => {
    let result = blogs;
    if (statusFilter) result = result.filter((b) => b.status === statusFilter);
    const q = search.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (b) =>
          (b.title || '').toLowerCase().includes(q) ||
          (b.slug || '').toLowerCase().includes(q) ||
          (Array.isArray(b.tags) ? b.tags.join(' ').toLowerCase() : '').includes(q),
      );
    }
    return result;
  }, [blogs, statusFilter, search]);

  const openCreate = () => {
    setEditingBlog(null);
    setShowEditor(true);
  };

  // Open the editor with the FULL post (list rows omit body_md/html). If the
  // fetch fails we must NOT open with the partial list row — saving it would
  // wipe the post body. Surface the error and bail instead.
  const openEdit = async (blog) => {
    try {
      const full = await adminGetBlog(adminKey, blog.id);
      if (!full) {
        toast.error('Could not load this post.');
        return;
      }
      setEditingBlog(full);
      setShowEditor(true);
    } catch (err) {
      toast.error(formatAdminError(err, 'Could not load this post.'));
    }
  };

  const closeEditor = () => {
    setShowEditor(false);
    setEditingBlog(null);
  };

  const handleSave = async (payload, { publish }) => {
    setSaving(true);
    try {
      let saved;
      if (editingBlog) {
        saved = await adminUpdateBlog(adminKey, editingBlog.id, payload);
        if (publish && saved?.status !== 'published') {
          saved = await adminPublishBlog(adminKey, editingBlog.id);
        } else if (!publish && saved?.status === 'published') {
          // "Save draft" on a published post takes it back offline.
          saved = await adminUnpublishBlog(adminKey, editingBlog.id);
        }
        toast.success(publish ? 'Post updated & published' : 'Draft saved');
      } else {
        saved = await adminCreateBlog(adminKey, payload);
        if (publish && saved?.id) {
          saved = await adminPublishBlog(adminKey, saved.id);
        }
        toast.success(publish ? 'Post published' : 'Draft created');
      }
      closeEditor();
      fetchBlogs();
    } catch (err) {
      toast.error(formatAdminError(err, 'Failed to save post.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (blog) => {
    try {
      if (blog.status === 'published') {
        await adminUnpublishBlog(adminKey, blog.id);
        toast.success('Moved to drafts');
      } else {
        await adminPublishBlog(adminKey, blog.id);
        toast.success('Published');
      }
      fetchBlogs();
    } catch (err) {
      toast.error(formatAdminError(err, 'Failed to update post.'));
    }
  };

  const handleDelete = async (blog) => {
    const ok = await adminConfirm({
      title: `Delete "${blog.title}"?`,
      message: 'The post is removed from the public blog (soft-delete). This cannot be undone from the UI.',
      tone: 'danger',
      confirmLabel: 'Delete post',
    });
    if (!ok) return;
    try {
      await adminDeleteBlog(adminKey, blog.id);
      toast.success('Post deleted');
      fetchBlogs();
    } catch (err) {
      toast.error(formatAdminError(err, 'Failed to delete post.'));
    }
  };

  if (!isAuthenticated) {
    return (
      <AdminAuthGate
        title="Admin · Blog"
        subtitle="Enter your admin key to manage blog posts."
        onAuthenticate={async (key) => {
          const res = await adminListBlogs(key);
          if (!res || typeof res !== 'object') throw new Error('Invalid response from server.');
          setKey(key);
        }}
      />
    );
  }

  const publishedCount = blogs.filter((b) => b.status === 'published').length;
  const draftCount = blogs.filter((b) => b.status === 'draft').length;

  return (
    <AdminShell>
      <AdminPageHeader
        title="Blog"
        subtitle={`${blogs.length} post${blogs.length === 1 ? '' : 's'} · ${publishedCount} published · ${draftCount} draft${draftCount === 1 ? '' : 's'}`}
        icon={<AdminIcon name="document" />}
        breadcrumbs={[{ label: 'Admin' }, { label: 'Blog' }]}
        actions={
          <>
            <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/jobs')}>Jobs</AdminToolbarButton>
            <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/companies')}>Companies</AdminToolbarButton>
            <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/ranker')}>Ranker</AdminToolbarButton>
            <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/analytics')}>Analytics</AdminToolbarButton>
            <AdminToolbarButton variant="secondary" onClick={() => navigate('/superadmin/verifications')}>Verifications</AdminToolbarButton>
            <AdminToolbarButton variant="secondary" onClick={() => window.open('/blogs', '_blank')}>View blog ↗</AdminToolbarButton>
            <AdminToolbarButton variant="primary" onClick={openCreate} icon={<AdminIcon name="plus" />}>New post</AdminToolbarButton>
            <AdminToolbarButton variant="ghost" size="sm" onClick={signOut}>Sign out</AdminToolbarButton>
          </>
        }
      />

      <AdminStatsBar
        stats={[
          { label: 'Published', value: publishedCount, tone: 'success', icon: <AdminIcon name="check" /> },
          { label: 'Drafts', value: draftCount, tone: 'warning', icon: <AdminIcon name="edit" /> },
          { label: 'Total views', value: blogs.reduce((s, b) => s + (b.viewCount || 0), 0), tone: 'info', icon: <AdminIcon name="users" /> },
        ]}
      />

      <AdminSearchBar
        query={search}
        onQueryChange={setSearch}
        placeholder="Filter by title, slug, or tag…"
        statusOptions={STATUS_TABS}
        activeStatus={statusFilter}
        onStatusChange={setStatusFilter}
        resultCount={visibleBlogs.length}
      />

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-100 text-red-700 rounded-lg text-sm font-medium flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 ml-2">✕</button>
        </div>
      )}

      {loading && blogs.length === 0 ? (
        <AdminEmptyState kind="loading" />
      ) : visibleBlogs.length === 0 ? (
        <AdminEmptyState
          title={search || statusFilter ? 'No posts match' : 'No posts yet'}
          message={search || statusFilter ? 'Try a different filter.' : 'Write your first post to get started.'}
          action={!search && !statusFilter ? <AdminToolbarButton variant="primary" onClick={openCreate}>New post</AdminToolbarButton> : null}
        />
      ) : (
        <AdminTable>
          <thead className="bg-gray-50">
            <tr>
              <AdminTH>Title</AdminTH>
              <AdminTH>Status</AdminTH>
              <AdminTH className="hidden md:table-cell">Author</AdminTH>
              <AdminTH className="hidden lg:table-cell">Tags</AdminTH>
              <AdminTH className="text-right hidden sm:table-cell">Views</AdminTH>
              <AdminTH className="hidden lg:table-cell">Updated</AdminTH>
              <AdminTH className="text-right">Actions</AdminTH>
            </tr>
          </thead>
          <tbody>
            {visibleBlogs.map((blog) => (
              <AdminTR key={blog.id}>
                <AdminTD className="font-medium text-gray-900">
                  <span className="inline-flex items-center gap-2">
                    {blog.coverImageUrl ? (
                      <img src={blog.coverImageUrl} alt="" className="w-8 h-8 rounded object-cover border border-gray-100" />
                    ) : null}
                    <span>
                      {blog.title}
                      <span className="block text-[11px] font-normal text-gray-400 font-mono">/blogs/{blog.slug}</span>
                    </span>
                  </span>
                </AdminTD>
                <AdminTD><AdminStatusBadge status={blog.status === 'published' ? 'active' : 'draft'} dot /></AdminTD>
                <AdminTD className="text-gray-600 hidden md:table-cell">{blog.authorName || '—'}</AdminTD>
                <AdminTD className="text-gray-500 hidden lg:table-cell">
                  {Array.isArray(blog.tags) && blog.tags.length ? blog.tags.slice(0, 3).join(', ') : '—'}
                </AdminTD>
                <AdminTD align="right" className="tabular-nums text-gray-500 hidden sm:table-cell">{blog.viewCount ?? 0}</AdminTD>
                <AdminTD className="text-gray-500 hidden lg:table-cell">{formatAdminDate(blog.updatedAt || blog.createdAt)}</AdminTD>
                <AdminTD align="right">
                  <div className="inline-flex items-center gap-1">
                    {blog.status === 'published' && (
                      <AdminToolbarButton variant="ghost" size="sm" onClick={() => window.open(`/blogs/${blog.slug}`, '_blank')}>View</AdminToolbarButton>
                    )}
                    <AdminToolbarButton variant="ghost" size="sm" onClick={() => handleTogglePublish(blog)}>
                      {blog.status === 'published' ? 'Unpublish' : 'Publish'}
                    </AdminToolbarButton>
                    <AdminToolbarButton variant="ghost" size="sm" onClick={() => openEdit(blog)}>Edit</AdminToolbarButton>
                    <AdminToolbarButton variant="ghost" size="sm" onClick={() => handleDelete(blog)} className="!text-red-600">Delete</AdminToolbarButton>
                  </div>
                </AdminTD>
              </AdminTR>
            ))}
          </tbody>
        </AdminTable>
      )}

      {showEditor && (
        <BlogEditorModal
          blog={editingBlog}
          onSave={handleSave}
          onClose={closeEditor}
          saving={saving}
          adminKey={adminKey}
        />
      )}
    </AdminShell>
  );
}
