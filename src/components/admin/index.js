// Single import surface for the admin design system.
//   import { AdminShell, AdminPageHeader, AdminIcon, ... } from '@/components/admin';

export { default as AdminShell } from './AdminShell';
export { default as AdminPageHeader } from './AdminPageHeader';
export { default as AdminAuthGate } from './AdminAuthGate';
export { default as AdminStatusBadge } from './AdminStatusBadge';
export { default as AdminStatsBar } from './AdminStatsBar';
export { default as AdminSearchBar } from './AdminSearchBar';
export { default as AdminEmptyState } from './AdminEmptyState';
export { default as AdminCommandPalette } from './AdminCommandPalette';
export { default as AdminToolbarButton } from './AdminToolbarButton';
export { default as AdminTable, AdminTH, AdminTR, AdminTD } from './AdminTable';
export { default as AdminIcon, ICONS as ADMIN_ICONS } from './AdminIcon';
export { default as AdminDrawer } from './AdminDrawer';
export { default as SearchablePicker } from './SearchablePicker';
export { AdminConfirmProvider } from './AdminConfirm';
export { adminConfirm } from './adminConfirmApi';
export { AdminAuthProvider } from './AdminAuthContext';
export { useAdminAuth } from './useAdminAuth';
