import { useEffect, useRef } from 'react';

/**
 * Debounced autosave hook that skips the initial mount and flushes
 * any unsaved changes immediately when the component unmounts.
 */
export function useAutosave(saveFn, payload, { delay = 600, enabled = true } = {}) {
  const serialized = JSON.stringify(payload);
  const lastSavedRef = useRef(serialized);
  const latestPayloadRef = useRef(payload);
  const latestSerializedRef = useRef(serialized);
  const saveFnRef = useRef(saveFn);
  const enabledRef = useRef(enabled);
  const timerRef = useRef(null);

  latestPayloadRef.current = payload;
  latestSerializedRef.current = serialized;
  saveFnRef.current = saveFn;
  enabledRef.current = enabled;

  useEffect(() => {
    if (!enabled) return;
    if (serialized === lastSavedRef.current) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      timerRef.current = null;
      const toSave = latestPayloadRef.current;
      const toSaveSerialized = latestSerializedRef.current;
      lastSavedRef.current = toSaveSerialized;
      try {
        await saveFnRef.current?.(toSave);
      } catch (err) {
        // Reset so a subsequent edit or retry can attempt saving again
        if (lastSavedRef.current === toSaveSerialized) {
          lastSavedRef.current = '';
        }
        console.error('Autosave failed:', err);
      }
    }, delay);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [serialized, delay, enabled]);

  // Flush any pending unsaved changes on unmount (e.g., switching steps)
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (!enabledRef.current) return;
      if (latestSerializedRef.current !== lastSavedRef.current) {
        lastSavedRef.current = latestSerializedRef.current;
        Promise.resolve(saveFnRef.current?.(latestPayloadRef.current)).catch((err) => {
          console.error('Autosave flush on unmount failed:', err);
        });
      }
    };
  }, []);
}
