/**
 * useReniToast — brand-appropriate toast notifications for Reni Cosmetics.
 *
 * Motion language: refined, clinical luxury.
 * - Success: gold (#C9A96E) — satisfying, reassuring
 * - Error: terracotta (#e07060) — clear failure, not aggressive
 * - Warning: amber (#d4a84b) — caution without anxiety
 * - Info/Loading: sage (#8aab96) — calm, informative
 *
 * All toasts use uppercase micro-labels and short copy.
 * Duration: 3.5s for success/info, 5s for errors/warnings.
 */

import { toast } from "sonner";

type ToastOptions = {
  description?: string;
  duration?: number;
  id?: string | number;
};

export function useReniToast() {
  const success = (message: string, opts?: ToastOptions) =>
    toast.success(message, {
      duration: opts?.duration ?? 3500,
      description: opts?.description,
      id: opts?.id,
    });

  const error = (message: string, opts?: ToastOptions) =>
    toast.error(message, {
      duration: opts?.duration ?? 5000,
      description: opts?.description,
      id: opts?.id,
    });

  const warning = (message: string, opts?: ToastOptions) =>
    toast.warning(message, {
      duration: opts?.duration ?? 5000,
      description: opts?.description,
      id: opts?.id,
    });

  const info = (message: string, opts?: ToastOptions) =>
    toast.info(message, {
      duration: opts?.duration ?? 3500,
      description: opts?.description,
      id: opts?.id,
    });

  const loading = (message: string, opts?: ToastOptions) =>
    toast.loading(message, {
      id: opts?.id,
      description: opts?.description,
    });

  const dismiss = (id?: string | number) => toast.dismiss(id);

  /**
   * promise — wraps an async operation with loading → success/error states.
   * Ideal for mutations where you want inline feedback without manual state.
   */
  const promise = <T>(
    fn: Promise<T>,
    messages: { loading: string; success: string; error: string }
  ) =>
    toast.promise(fn, {
      loading: messages.loading,
      success: messages.success,
      error: messages.error,
    });

  return { success, error, warning, info, loading, dismiss, promise };
}
