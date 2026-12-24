'use client';

import { FC, ReactNode, useEffect, useRef, useState } from 'react';
import clsx from 'clsx';

// the confirm sits beside the button, so a double click cannot reach it
export const ConfirmButton: FC<{
  children: ReactNode;
  confirm?: ReactNode;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
}> = ({ children, confirm, onConfirm, disabled, className }) => {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const esc = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <span ref={root} className="dash-confirm">
      <button
        type="button"
        className={clsx('btn btn-ghost', className)}
        disabled={disabled}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {children}
      </button>
      {open && (
        <span className="dash-confirm-bubble" role="dialog">
          <button
            type="button"
            className="btn btn-danger !h-8"
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            {confirm ?? children}
          </button>
        </span>
      )}
    </span>
  );
};
