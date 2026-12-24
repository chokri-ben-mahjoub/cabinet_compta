import { useEffect, useRef, type ReactNode } from 'react';
import Icon from './Icon';

export function Alert({ children, tone = 'bad' }: { children: ReactNode; tone?: 'bad' | 'good' }) {
  if (!children) return null;
  return (
    <p role="alert" className={`rounded border-s-4 px-4 py-3 text-sm font-medium ${tone === 'bad' ? 'border-late bg-late-soft text-late' : 'border-done bg-soft text-done'}`}>
      {children}
    </p>
  );
}

/** Fenêtre modale native : feuille en bas sur téléphone, centrée sur ordinateur. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-lg border border-line bg-surface p-5 text-ink backdrop:bg-black/50 sm:m-auto sm:max-w-lg sm:rounded-lg sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{title}</h2>
        <button type="button" onClick={onClose} className="btn-icon" aria-label="Fermer"><Icon name="close" /></button>
      </div>
      {children}
    </dialog>
  );
}
