// Publish only successful local writes. Storage events cover other tabs.
export function committed(key) {
  if (typeof window !== 'undefined' && window.CustomEvent)
    window.dispatchEvent(new window.CustomEvent('atlas-committed',{detail:key}));
}
