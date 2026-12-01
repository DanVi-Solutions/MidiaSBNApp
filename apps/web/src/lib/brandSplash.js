export const SPLASH_PHASE = Object.freeze({
  PLAY: "play",
  LOADING: "loading",
  LEAVE: "leave",
  DONE: "done",
});

const SESSION_KEY = "servus_splash_v1";
const AUTH_STORAGE_KEY = "servus_session";
const PATHS_WITHOUT_SPLASH = ["/agenda-anual"];
const PRIVATE_ROUTE_PREFIXES = [
  "/schedule",
  "/agenda",
  "/demands",
  "/songs",
  "/participants",
  "/ministries",
  "/recurring-events",
  "/availability",
  "/reports",
  "/profile",
  "/settings",
];

function normalizePath(pathname) {
  return String(pathname || "/").replace(/\/+$/, "") || "/";
}

export function isSplashManagedPath(pathname) {
  const normalized = normalizePath(pathname);
  if (PATHS_WITHOUT_SPLASH.includes(normalized)) {
    return false;
  }
  if (normalized === "/") {
    return true;
  }
  return PRIVATE_ROUTE_PREFIXES.some(
    (prefix) =>
      normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

export const SPLASH_INIT_SCRIPT = `(function(){try{var p=window.location.pathname.replace(/\\/+$/,"")||"/";if(${JSON.stringify(PATHS_WITHOUT_SPLASH)}.indexOf(p)>=0)return;if(!window.sessionStorage.getItem("${SESSION_KEY}")){window.sessionStorage.setItem("${SESSION_KEY}","1");document.documentElement.dataset.splash="${SPLASH_PHASE.PLAY}";return;}var prefixes=${JSON.stringify(PRIVATE_ROUTE_PREFIXES)};var isPrivate=false;for(var i=0;i<prefixes.length;i++){var pref=prefixes[i];if(p===pref||p.indexOf(pref+"/")===0){isPrivate=true;break;}}var hasSession=false;try{hasSession=Boolean(window.localStorage.getItem("${AUTH_STORAGE_KEY}"));}catch(e){}if(isPrivate||(p==="/"&&hasSession)){document.documentElement.dataset.splash="${SPLASH_PHASE.LOADING}";}}catch(e){}})();`;

function createSignal() {
  let resolve;
  const state = { isResolved: false };
  const promise = new Promise((done) => {
    resolve = () => {
      if (state.isResolved) return;
      state.isResolved = true;
      done();
    };
  });
  return {
    promise,
    resolve,
    isResolved: () => state.isResolved,
  };
}

let appReady = createSignal();
let splashDone = createSignal();
const loadingListeners = new Set();

export const markAppReady = () => appReady.resolve();
export const whenAppReady = () => appReady.promise;
export const isAppReady = () => appReady.isResolved();
export const markSplashDone = () => splashDone.resolve();
export const whenSplashDone = () => splashDone.promise;

export function subscribeLoadingSplash(listener) {
  if (typeof listener !== "function") {
    return () => {};
  }
  loadingListeners.add(listener);
  return () => {
    loadingListeners.delete(listener);
  };
}

export function startLoadingSplash() {
  if (typeof document === "undefined") return false;
  const root = document.documentElement;
  if (
    root.dataset.splash === SPLASH_PHASE.PLAY ||
    root.dataset.splash === SPLASH_PHASE.LOADING
  ) {
    return false;
  }

  appReady = createSignal();
  splashDone = createSignal();
  root.dataset.splash = SPLASH_PHASE.LOADING;
  delete root.dataset.splashStatus;
  delete root.dataset.splashLoader;

  for (const listener of loadingListeners) {
    try {
      listener();
    } catch {
      // Ignore listener failure
    }
  }

  return true;
}
