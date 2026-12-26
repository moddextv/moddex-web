'use client';

import clsx from 'clsx';
import { CSSProperties, FC, ReactNode, useId, useState } from 'react';

import { ChevronDownIcon } from '@/components/Icons';

interface RevealProps {
  open: boolean;
  id?: string;
  // stays in the html while closed
  keep?: boolean;
  className?: string;
  children: ReactNode;
}

export const Reveal: FC<RevealProps> = ({ open, id, keep = false, className, children }) => {
  const [mounted, setMounted] = useState(open || keep);
  if (open && !mounted) setMounted(true);

  if (!mounted) return null;

  return (
    <div
      id={id}
      className={clsx('reveal', open && 'is-open', className)}
      inert={!open}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && !open && !keep) setMounted(false);
      }}
    >
      <div className="reveal-body">{children}</div>
    </div>
  );
};

interface AccordionProps {
  head: ReactNode;
  className?: string;
  headClass?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export const Accordion: FC<AccordionProps> = ({ head, className, headClass, style, children }) => {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <div className={clsx('accordion', open && 'is-open', className)} style={style}>
      <button
        type="button"
        className={clsx('accordion-head', headClass)}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {head}
        <ChevronDownIcon size={14} color="accordion-chevron" />
      </button>
      <Reveal id={id} open={open} keep>
        {children}
      </Reveal>
    </div>
  );
};
