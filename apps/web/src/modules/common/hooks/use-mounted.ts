import { useSyncExternalStore } from "react";

// Returns false during SSR and the hydration pass, true on the first update
// after hydration. Lets breakpoint-dependent branches keep the server DOM for
// the initial client render instead of tearing it down mid-hydration.
export const useMounted = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
