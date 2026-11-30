export const SPLASH_PHASE = Object.freeze({
  PLAY: "play",
  LEAVE: "leave",
  DONE: "done",
});

const SESSION_KEY = "midia_sbn_splash_v1";
const PATHS_WITHOUT_SPLASH = ["/agenda-sobrenatural"];

export const SPLASH_INIT_SCRIPT = `(function(){try{var skip=${JSON.stringify(PATHS_WITHOUT_SPLASH)}.indexOf(window.location.pathname.replace(/\\/+$/,""))>=0;if(skip||window.sessionStorage.getItem("${SESSION_KEY}"))return;window.sessionStorage.setItem("${SESSION_KEY}","1");document.documentElement.dataset.splash="${SPLASH_PHASE.PLAY}";}catch(e){}})();`;

function createSignal() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const appReady = createSignal();
const splashDone = createSignal();

export const markAppReady = () => appReady.resolve();
export const whenAppReady = () => appReady.promise;
export const markSplashDone = () => splashDone.resolve();
export const whenSplashDone = () => splashDone.promise;
