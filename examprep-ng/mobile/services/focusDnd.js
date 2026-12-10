import { NativeModules } from 'react-native';
import { getFocusMode } from './focusMode';

// Focus Mode on Android is real Do Not Disturb priority mode (native module).
// The Focus screen handles the grant-permission prompt; session starts simply
// re-apply it so protection is on even if focus was enabled on web/another device.
export const applySessionDnd = async (user) => {
  try {
    const mod = NativeModules.FocusDnd;
    if (!mod) return;
    const prefs = await getFocusMode().catch(() => null);
    const enabled = prefs?.enabled || user?.focus_mode_enabled;
    if (!enabled) return;
    const granted = await mod.isPolicyAccessGranted();
    if (!granted) return;
    await mod.setPriorityMode(true, prefs?.allowedApps?.length ? prefs.allowedApps : ['phone', 'whatsapp', 'telegram']);
  } catch (_) {
    // DND is best-effort at session start; the Focus screen explains permissions.
  }
};

// Screenshot/screen-record protection, scoped to exam sessions by the caller.
export const setSecureCapture = async (enabled) => {
  try {
    const mod = NativeModules.FocusDnd;
    if (mod?.setSecureEnabled) await mod.setSecureEnabled(Boolean(enabled));
  } catch (_) {}
};

export const focusDndAvailable = () => {
  try { return Boolean(NativeModules.FocusDnd); } catch (_) { return false; }
};
