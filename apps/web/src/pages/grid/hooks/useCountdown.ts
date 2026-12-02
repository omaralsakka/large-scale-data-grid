import { useEffect, useState } from "react";

const TICK_MS = 250;

/** Whole seconds left until `deadline` (epoch ms), ticking while one is set. */
export const useCountdown = (deadline: number | undefined) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (deadline === undefined) return;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [deadline]);

  return deadline === undefined ? undefined : Math.max(0, Math.ceil((deadline - now) / 1000));
};
