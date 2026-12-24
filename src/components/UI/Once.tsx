'use client';

import { FC, ReactNode, useEffect, useState } from 'react';

// first page of a visit only, remembered by the browser
export const Once: FC<{ id: string; children: ReactNode }> = ({ id, children }) => {
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const key = `once:${id}`;

    try {
      if (sessionStorage.getItem(key)) {
        setSeen(true);
        return;
      }

      sessionStorage.setItem(key, '1');
    } catch {
      // private mode or blocked storage: show it, as the server did
    }
  }, [id]);

  return seen ? null : <>{children}</>;
};
