import { useEffect, useState } from "react";

/**
 * The time, updated until a moment has passed.
 *
 * @param until - When to stop updating, in milliseconds.
 */
export function useNow(until: number) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() > until) clearInterval(timer);
    }, 200);

    return () => clearInterval(timer);
  }, [until]);

  return now;
}
