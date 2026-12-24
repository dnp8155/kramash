/**
 * Used to show a "Some data could not be loaded — showing last saved" toast with a Refresh button. That message now
 * lives in ONE place, the banner under the header (components/common/SavedDataNotice.jsx), so this does nothing and the
 * page isn't told twice. The pages still call it, so nothing else had to change.
 */
export function usePartialErrorToast() {
  /* intentionally empty: see SavedDataNotice */
}
