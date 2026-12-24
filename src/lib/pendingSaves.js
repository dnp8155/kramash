// Price saves that are shown on screen before the server confirms them (add-ons, service prices, the
// event's price). Work that writes to the database from those numbers, such as recalculating payment
// milestones, waits until none are pending, so it never stores a price that might still be rolled back.
import { useSyncExternalStore } from "react";

let pending = 0;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

// Call when an instant save starts; call the returned function once it has finished (saved or failed).
export function beginPendingSave() {
  pending += 1;
  emit();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    pending = Math.max(0, pending - 1);
    emit();
  };
}

export function pendingSaveCount() {
  return pending;
}

export function usePendingSaves() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => pending,
    () => 0
  );
}
