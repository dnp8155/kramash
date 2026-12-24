import { useEffect, useRef, useCallback } from "react";

// An inline suggestion list pushes the fields below it down. Closing it the moment a tap starts elsewhere would
// move those fields up mid-tap, so the tap could land on the wrong thing. This closes it once the tap is finished
// (or straight away when focus left by keyboard).
export function useCloseAfterTap(close) {
  const down = useRef(false);
  const pending = useRef(false);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const onDown = () => { down.current = true; };
    const onUp = () => {
      down.current = false;
      if (pending.current) { pending.current = false; setTimeout(() => closeRef.current(), 0); }
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("pointerup", onUp, true);
    document.addEventListener("pointercancel", onUp, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("pointercancel", onUp, true);
    };
  }, []);
  return useCallback(() => {
    if (down.current) pending.current = true;
    else closeRef.current();
  }, []);
}
