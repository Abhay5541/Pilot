/**
 * Lightweight, safe haptic feedback for Android/supporting mobile browsers.
 * Silently no-ops on iOS Safari, desktop browsers, or when Reduced Motion is enabled.
 */
function canVibrate(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  if (typeof navigator.vibrate !== "function") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return false;
  }
  return true;
}

export function hapticTap(): void {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(10);
  } catch {
    // Ignore vibration permission/API errors
  }
}

export function hapticSuccess(): void {
  if (!canVibrate()) return;
  try {
    navigator.vibrate([15, 40, 25]);
  } catch {
    // Ignore vibration permission/API errors
  }
}

export function hapticError(): void {
  if (!canVibrate()) return;
  try {
    navigator.vibrate([25, 35, 25]);
  } catch {
    // Ignore vibration permission/API errors
  }
}
