import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { ScreenOrientation } from '@capacitor/screen-orientation';

export type HapticKind =
  | 'selection'
  | 'light'
  | 'medium'
  | 'heavy'
  | 'success'
  | 'warning'
  | 'error';

let hapticsEnabled = true;

export function setHapticsEnabled(enabled: boolean) {
  hapticsEnabled = enabled;
}

export function isNativeIOS(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
}

export async function initIOSPlatform(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await StatusBar.setStyle({ style: Style.Light });
    await StatusBar.setOverlaysWebView({ overlay: true });
  } catch {
    // Web or unsupported platform.
  }

  try {
    await ScreenOrientation.lock({ orientation: 'portrait' });
  } catch {
    // Orientation lock may be restricted on iPad multitasking.
  }
}

export function triggerHaptic(kind: HapticKind): void {
  if (!hapticsEnabled) return;

  if (Capacitor.isNativePlatform()) {
    switch (kind) {
      case 'selection':
        void Haptics.selectionChanged().catch(() => {});
        return;
      case 'light':
        void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
        return;
      case 'medium':
        void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
        return;
      case 'heavy':
        void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
        return;
      case 'success':
        void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
        return;
      case 'warning':
        void Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
        return;
      case 'error':
        void Haptics.notification({ type: NotificationType.Error }).catch(() => {});
        return;
    }
  }

  // Graceful fallback on browsers supporting Vibration API.
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    const pattern =
      kind === 'heavy' || kind === 'error'
        ? [18, 20, 28]
        : kind === 'success'
          ? [12, 30, 18]
          : kind === 'medium'
            ? 14
            : 6;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore browser gesture restrictions.
    }
  }
}
