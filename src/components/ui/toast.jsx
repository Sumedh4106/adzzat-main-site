import { createContext, useContext } from 'react';

// The toast() function, provided by <ToastProvider> in toast-provider.jsx.
export const ToastContext = createContext(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within <ToastProvider>');
  return ctx;
}
