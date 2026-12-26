import { useSyncExternalStore } from 'react';

// the server only knows UTC, the reader's zone takes over once hydrated
export const useZone = () =>
  useSyncExternalStore(
    () => () => {},
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => 'UTC'
  );
