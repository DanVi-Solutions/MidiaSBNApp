const SESSION_KEY = "servus_workspace_ribbons_v1";

export function claimWorkspaceRibbonsIntro() {
  try {
    if (window.sessionStorage.getItem(SESSION_KEY)) return false;
    window.sessionStorage.setItem(SESSION_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

export function hasPlayedWorkspaceRibbonsIntro() {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) !== null;
  } catch {
    return true;
  }
}

export function resetWorkspaceRibbonsIntro() {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    return;
  }
}
