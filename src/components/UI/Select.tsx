'use client';

import { KeyboardEvent, ReactNode, useEffect, useId, useRef, useState } from 'react';
import clsx from 'clsx';

import { ChevronDownIcon } from '@/components/Icons';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
  lead?: ReactNode;
}

export function Select<T extends string>({
  value,
  options,
  onChange,
  label,
  disabled,
  className,
  align = 'start'
}: {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  label: string;
  disabled?: boolean;
  className?: string;
  align?: 'start' | 'end';
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const current = options.find((option) => option.value === value) ?? options[0]!;

  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  const show = () => {
    setActive(Math.max(0, options.indexOf(current)));
    setOpen(true);
  };

  const pick = (option: SelectOption<T>) => {
    setOpen(false);
    if (option.value !== value) onChange(option.value);
  };

  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return setOpen(false);
    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault();
      return show();
    }
    if (!open) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => Math.min(options.length - 1, index + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => Math.max(0, index - 1));
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      pick(options[active]!);
    } else if (event.key === 'Tab') setOpen(false);
  };

  return (
    <div ref={root} className={clsx('ui-select', className)}>
      <button
        type="button"
        className="ui-select-button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={keys}
      >
        {current.lead}
        <span className="truncate">{current.label}</span>
        <ChevronDownIcon size={14} />
      </button>

      {open && (
        <ul
          id={id}
          role="listbox"
          aria-label={label}
          className={clsx('ui-select-list', align === 'end' && 'is-end')}
        >
          {options.map((option, index) => (
            <li
              key={option.value}
              role="option"
              aria-selected={option.value === value}
              className={clsx('ui-select-option', index === active && 'is-active')}
              onMouseEnter={() => setActive(index)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(option)}
            >
              {option.lead}
              <span className="flex flex-col min-w-0">
                <span className="truncate">{option.label}</span>
                {option.hint && <span className="ui-select-hint">{option.hint}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
