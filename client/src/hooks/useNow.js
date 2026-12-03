import { useEffect, useState } from "react";

// Returns the current time and re-renders the calling component on an
// interval. Use it only in the small components that show a live timer, so
// the rest of the page does not re-render every second.
export default function useNow(active = true, interval = 1000) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(id);
  }, [active, interval]);

  return now;
}
