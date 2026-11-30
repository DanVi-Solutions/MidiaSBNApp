import {
  DEVICE_PUSH_STATE,
  isPushPermissionUndecided,
  readDevicePushState,
} from "@/features/notifications/lib/devicePush";

const STORAGE_KEY = "midia_sbn_device_onboarding";

function readOnboardedCredentials() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function rememberDeviceOnboarding(credentialId) {
  if (typeof window === "undefined" || !credentialId) return;
  try {
    const credentialIds = new Set(readOnboardedCredentials()).add(credentialId);
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([...credentialIds]),
    );
  } catch {
    return;
  }
}

export async function shouldOfferDeviceOnboarding(credentialId) {
  if (!credentialId || readOnboardedCredentials().includes(credentialId)) {
    return false;
  }
  const state = await readDevicePushState();
  return (
    state === DEVICE_PUSH_STATE.NEEDS_INSTALL ||
    (state === DEVICE_PUSH_STATE.OFF && isPushPermissionUndecided())
  );
}
