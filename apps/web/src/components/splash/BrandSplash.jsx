"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { RibbonBackdrop } from "@/components/ribbons/RibbonBackdrop";
import { ServusLogoMotion } from "@/components/splash/ServusLogoMotion";
import {
  SPLASH_PHASE,
  isAppReady,
  isSplashManagedPath,
  markAppReady,
  markSplashDone,
  subscribeLoadingSplash,
  whenAppReady,
} from "@/lib/brandSplash";
import styles from "./BrandSplash.module.css";

const LONGEST_TIMED_ANIMATION_MS = 2500;
const HOLD_MS = 350;
const INTRO_LIMIT_MS = 4000;
const CREDENTIAL_MESSAGE_DELAY_MS = 4000;
const LEAVE_LIMIT_MS = 2000;
const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

function nextFrames() {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(resolve);
    });
  });
}

function whenAnimationsEnd(element, limit) {
  if (!element) return Promise.resolve();
  const finite = element
    .getAnimations({ subtree: true })
    .filter(
      (animation) =>
        animation.effect.getComputedTiming().endTime <=
        LONGEST_TIMED_ANIMATION_MS,
    );
  return Promise.race([
    Promise.allSettled(finite.map((animation) => animation.finished)),
    wait(limit),
  ]);
}

function whenSkipped(signal) {
  return new Promise((resolve) => {
    window.addEventListener("pointerdown", resolve, { signal });
    window.addEventListener("keydown", resolve, { signal });
  });
}

export function BrandSplash() {
  const pathname = usePathname();
  const rootRef = useRef(null);
  const runIdRef = useRef(0);
  const hasInitializedRef = useRef(false);

  useEffect(() => {
    if (pathname && !isSplashManagedPath(pathname)) {
      markAppReady();
    }
  }, [pathname]);

  useEffect(() => {
    const root = document.documentElement;

    async function finishWithLeave(element, runId) {
      if (runId !== runIdRef.current) return;
      root.dataset.splash = SPLASH_PHASE.LEAVE;
      await whenAnimationsEnd(element, LEAVE_LIMIT_MS);
      if (runId !== runIdRef.current) return;
      root.dataset.splash = SPLASH_PHASE.DONE;
      delete root.dataset.splashLoader;
      delete root.dataset.splashStatus;
      markSplashDone();
    }

    async function waitWithCredentialStatus(promise, isReady, runId) {
      const statusTimer = window.setTimeout(() => {
        if (runId === runIdRef.current && !isReady()) {
          root.dataset.splashStatus = "visible";
        }
      }, CREDENTIAL_MESSAGE_DELAY_MS);
      try {
        await promise;
      } finally {
        window.clearTimeout(statusTimer);
      }
    }

    async function playIntroSplash(element, runId) {
      const listeners = new AbortController();
      let ready = isAppReady();
      const readyPromise = whenAppReady().then(() => {
        ready = true;
      });
      const introDone = whenAnimationsEnd(element, INTRO_LIMIT_MS).then(() =>
        wait(HOLD_MS)
      );

      await Promise.race([
        Promise.all([whenSkipped(listeners.signal), readyPromise]),
        introDone,
      ]);
      listeners.abort();
      if (runId !== runIdRef.current) return;

      if (!ready) {
        root.dataset.splashLoader = "visible";
        await waitWithCredentialStatus(readyPromise, () => ready, runId);
      }

      await finishWithLeave(element, runId);
    }

    async function playLoadingSplash(element, runId) {
      let ready = isAppReady();
      const readyPromise = whenAppReady().then(() => {
        ready = true;
      });

      await waitWithCredentialStatus(
        Promise.all([readyPromise, nextFrames()]),
        () => ready,
        runId
      );
      if (runId !== runIdRef.current) return;
      root.dataset.splashLoader = "visible";
      await finishWithLeave(element, runId);
    }

    const unsubscribe = subscribeLoadingSplash(() => {
      const id = ++runIdRef.current;
      playLoadingSplash(rootRef.current, id).catch(() => {
        if (id === runIdRef.current) {
          root.dataset.splash = SPLASH_PHASE.DONE;
          delete root.dataset.splashLoader;
          delete root.dataset.splashStatus;
          markSplashDone();
        }
      });
    });

    if (!hasInitializedRef.current) {
      hasInitializedRef.current = true;
      const phase = root.dataset.splash;
      if (phase === SPLASH_PHASE.PLAY) {
        const id = ++runIdRef.current;
        playIntroSplash(rootRef.current, id).catch(() => {
          if (id === runIdRef.current) {
            root.dataset.splash = SPLASH_PHASE.DONE;
            delete root.dataset.splashLoader;
            delete root.dataset.splashStatus;
            markSplashDone();
          }
        });
      } else if (phase === SPLASH_PHASE.LOADING) {
        const id = ++runIdRef.current;
        playLoadingSplash(rootRef.current, id).catch(() => {
          if (id === runIdRef.current) {
            root.dataset.splash = SPLASH_PHASE.DONE;
            delete root.dataset.splashLoader;
            delete root.dataset.splashStatus;
            markSplashDone();
          }
        });
      } else {
        markSplashDone();
      }
    }

    return () => {
      unsubscribe();
    };
  }, []);

  return (
    <div ref={rootRef} className={styles.splash} aria-hidden="true">
      <RibbonBackdrop
        gradientId="servus-splash-backdrop"
        className={styles.backdrop}
        ribbonClassName={styles.backdropRibbon}
      />
      <ServusLogoMotion />
      <div className={styles.progress}>
        <span className={styles.loader} />
        <p className={styles.statusMessage}>Carregando credencial...</p>
      </div>
      <div className={styles.wave} />
    </div>
  );
}
