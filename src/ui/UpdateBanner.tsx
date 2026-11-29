// When a newer build is live, offer a reload. Checks version.json on open, on return to the app, and every half hour.
import { useEffect, useState } from 'react';

export function UpdateBanner() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (import.meta.env.DEV) return;
    let stop = false;
    async function check() {
      try {
        const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
        const { version } = (await res.json()) as { version?: string };
        if (!stop && version && version !== __APP_VERSION__) setReady(true);
      } catch {
        /* offline: try later */
      }
    }
    void check();
    const onVis = () => { if (document.visibilityState === 'visible') void check(); };
    document.addEventListener('visibilitychange', onVis);
    const t = window.setInterval(check, 30 * 60 * 1000);
    return () => {
      stop = true;
      document.removeEventListener('visibilitychange', onVis);
      window.clearInterval(t);
    };
  }, []);

  if (!ready) return null;
  return (
    <div className="banner update" role="status">
      <span className="grow">A new version of the app is ready.</span>
      <button className="btn small" type="button" onClick={() => location.reload()}>Reload</button>
    </div>
  );
}
