import { useCallback, useEffect, useRef, useState } from 'react';

export function useClosingTransition(
  onClose: () => void,
  durationMs = 120,
  isOpen = true
) {
  const [closing, setClosing] = useState(false);
  const timerRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  const closeDelay = Math.min(durationMs, 120);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (isOpen) {
      setClosing(false);
    }
  }, [isOpen]);

  const requestClose = useCallback(() => {
    if (closing || !isOpen) return;
    setClosing(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setClosing(false);
      onCloseRef.current();
    }, closeDelay);
  }, [closing, closeDelay, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, requestClose]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  return { closing, requestClose };
}
