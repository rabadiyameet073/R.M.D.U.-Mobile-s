import { useEffect, useState } from 'react';

/**
 * Keeps conditional dropdowns, modals, and bottom-sheets mounted during their
 * CSS exit animation (`isClosing`), while immediately honoring reduced motion.
 */
export function useAnimatedPresence(isOpen, exitMs = 240) {
  const [rendered, setRendered] = useState(Boolean(isOpen));
  const [phase, setPhase] = useState(() => (isOpen ? 'open' : 'closed'));

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (isOpen) {
      setRendered(true);
      if (reduced) {
        setPhase('open');
        return undefined;
      }
      const raf = requestAnimationFrame(() => setPhase('open'));
      return () => cancelAnimationFrame(raf);
    }

    if (!rendered) {
      setPhase('closed');
      return undefined;
    }

    if (reduced || exitMs <= 0) {
      setRendered(false);
      setPhase('closed');
      return undefined;
    }

    setPhase('closing');
    const timer = setTimeout(() => {
      setRendered(false);
      setPhase('closed');
    }, exitMs);
    return () => clearTimeout(timer);
  }, [isOpen, exitMs, rendered]);

  return {
    rendered,
    isClosing: phase === 'closing',
    isOpenPhase: phase === 'open',
  };
}
