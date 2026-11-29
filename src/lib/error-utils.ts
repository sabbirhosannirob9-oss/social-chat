export function isAbortError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof DOMException && error.name === 'AbortError') return true;
  if (typeof error === 'object' && 'name' in error) {
    return (error as { name?: unknown }).name === 'AbortError';
  }
  return false;
}

export function getFriendlyErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  if (!error) return fallback;

  if (typeof error === 'string') {
    const trimmed = error.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }

  if (error instanceof Error && error.message.trim()) {
    const msg = error.message.trim();
    if (msg.toLowerCase().includes('failed to fetch')) {
      return 'Network connection issue. Please check your internet and try again.';
    }
    return msg;
  }

  if (typeof error === 'object' && 'message' in error) {
    const rawMsg = (error as { message?: unknown }).message;
    if (typeof rawMsg === 'string' && rawMsg.trim()) {
      return rawMsg.trim();
    }
  }

  return fallback;
}
