import { create } from 'zustand';

export interface ToastMessage {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

/** One short message at the bottom of the screen, optionally with an Undo. */
export const useToast = create<{ toast: ToastMessage | null }>(() => ({ toast: null }));

let counter = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

export function showToast(text: string, action?: ToastMessage['action']): void {
  counter += 1;
  const id = counter;
  useToast.setState({ toast: { id, text, action } });
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => hideToast(id), action ? 6000 : 3200);
}

export function hideToast(id?: number): void {
  const current = useToast.getState().toast;
  if (current && (id === undefined || current.id === id)) useToast.setState({ toast: null });
}
