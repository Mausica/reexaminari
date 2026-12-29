/**
 * Firestore errors arrive as a JSON string with technical details
 * (see handleFirestoreError), Firebase sign-in errors as English codes.
 * People get a plain sentence instead; the details stay in the console.
 */
export function friendlyError(err: unknown, fallback: string): string {
  const message = err instanceof Error ? err.message : '';
  if (!message) return fallback;
  if (!message.startsWith('{') && !message.startsWith('Firebase')) {
    return message;
  }

  const lower = message.toLowerCase();
  if (lower.includes('permission')) {
    return 'Contul conectat nu are dreptul să facă această operație.';
  }
  if (
    lower.includes('offline') ||
    lower.includes('unavailable') ||
    lower.includes('network')
  ) {
    return 'Nu există conexiune la internet. Încercați din nou.';
  }
  if (lower.includes('popup-blocked')) {
    return 'Browserul a blocat fereastra de conectare. Permiteți ferestrele pop-up și încercați din nou.';
  }
  return fallback;
}
