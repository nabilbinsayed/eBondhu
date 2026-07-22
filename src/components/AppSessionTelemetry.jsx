// Tiny side-effect component: fires an 'app_open' telemetry event on mount
// and an 'app_close' on `pagehide`. Lives at the root so it covers every
// authenticated route without polluting page components.

import { useEffect } from 'react';
import { installAppSessionTelemetry } from '../services/telemetry';

export function AppSessionTelemetry() {
  useEffect(() => {
    // The install function is idempotent and dedupes via a window flag, so
    // calling it on every mount (e.g. after route changes) is safe.
    const cleanup = installAppSessionTelemetry();
    return cleanup;
  }, []);
  return null;
}

export default AppSessionTelemetry;
