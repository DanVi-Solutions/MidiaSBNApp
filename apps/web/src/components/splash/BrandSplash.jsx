"use client";

import { useEffect, useRef } from "react";
import {
  ACCENT,
  LOGO_VIEW_BOX,
  LOWER_HALVES,
  UPPER_HALVES,
  WORD_LETTERS,
} from "@/components/splash/brandLogoPaths";
import { SPLASH_PHASE, markSplashDone, whenAppReady } from "@/lib/brandSplash";
import styles from "./BrandSplash.module.css";

const LONGEST_TIMED_ANIMATION_MS = 2500;
const HOLD_MS = 350;
const INTRO_LIMIT_MS = 4000;
const READY_LIMIT_MS = 4500;
const LEAVE_LIMIT_MS = 2000;
const UPPER_CLIP_ID = "brand-splash-upper";
const LOWER_CLIP_ID = "brand-splash-lower";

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

const order = (index) => ({ "--i": index });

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
      <div className={styles.glow} />
      <svg className={styles.logo} viewBox={LOGO_VIEW_BOX}>
        <defs>
          <clipPath id={UPPER_CLIP_ID}>
            <rect x="0" y="-60" width="684" height="207" />
          </clipPath>
          <clipPath id={LOWER_CLIP_ID}>
            <rect x="0" y="180" width="684" height="180" />
          </clipPath>
        </defs>

        <g clipPath={`url(#${UPPER_CLIP_ID})`}>
          {UPPER_HALVES.map((path, index) => (
            <path
              key={index}
              d={path}
              style={order(index)}
              className={styles.upper}
            />
          ))}
        </g>
        <g clipPath={`url(#${LOWER_CLIP_ID})`}>
          {LOWER_HALVES.map((path, index) => (
            <path
              key={index}
              d={path}
              style={order(index)}
              className={styles.lower}
            />
          ))}
        </g>
        {WORD_LETTERS.map((path, index) => (
          <path
            key={index}
            d={path}
            style={order(index)}
            className={styles.letter}
          />
        ))}
        <path d={ACCENT} className={styles.accent} />
        <rect
          x="32"
          y="161"
          width="610"
          height="4"
          rx="2"
          className={styles.beam}
        />
        <circle cx="337" cy="163" r="8" className={styles.spark} />
      </svg>
      <span className={styles.loader} />
      <div className={styles.wave} />
    </div>
  );
}
