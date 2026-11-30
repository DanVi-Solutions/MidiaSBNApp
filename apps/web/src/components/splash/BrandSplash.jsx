"use client";

import { useEffect, useRef } from "react";
import { RibbonBackdrop } from "@/components/ribbons/RibbonBackdrop";
import { ServusLogoMotion } from "@/components/splash/ServusLogoMotion";
import { SPLASH_PHASE, markSplashDone, whenAppReady } from "@/lib/brandSplash";
import styles from "./BrandSplash.module.css";

const LONGEST_TIMED_ANIMATION_MS = 2500;
const HOLD_MS = 350;
const INTRO_LIMIT_MS = 4000;
const READY_LIMIT_MS = 4500;
const LEAVE_LIMIT_MS = 2000;
const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

function whenAnimationsEnd(element, limit) {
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

async function playSplash(element) {
  const root = document.documentElement;
  const listeners = new AbortController();

  await Promise.race([
    whenSkipped(listeners.signal),
    whenAnimationsEnd(element, INTRO_LIMIT_MS)
      .then(() => wait(HOLD_MS))
      .then(() => Promise.race([whenAppReady(), wait(READY_LIMIT_MS)])),
  ]);
  listeners.abort();

  root.dataset.splash = SPLASH_PHASE.LEAVE;
  await whenAnimationsEnd(element, LEAVE_LIMIT_MS);
  root.dataset.splash = SPLASH_PHASE.DONE;
}

export function BrandSplash() {
  const rootRef = useRef(null);
  const hasStartedRef = useRef(false);

  useEffect(() => {
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;

    if (document.documentElement.dataset.splash !== SPLASH_PHASE.PLAY) {
      markSplashDone();
      return;
    }
    playSplash(rootRef.current).finally(markSplashDone);
  }, []);

  return (
    <div ref={rootRef} className={styles.splash} aria-hidden="true">
      <RibbonBackdrop
        gradientId="servus-splash-backdrop"
        className={styles.backdrop}
        ribbonClassName={styles.backdropRibbon}
      />
      <ServusLogoMotion />
      <span className={styles.loader} />
      <div className={styles.wave} />
    </div>
  );
}
