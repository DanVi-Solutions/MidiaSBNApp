"use client";

import { useLayoutEffect, useRef } from "react";
import { RibbonBackdrop } from "@/components/ribbons/RibbonBackdrop";
import { whenSplashDone } from "@/lib/brandSplash";
import {
  claimWorkspaceRibbonsIntro,
  hasPlayedWorkspaceRibbonsIntro,
} from "@/lib/workspaceRibbons";
import styles from "./WorkspaceRibbons.module.css";

const PHASE = Object.freeze({ DRAWING: "drawing", STILL: "still" });

export function WorkspaceRibbons() {
  const rootRef = useRef(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    let isCancelled = false;

    if (hasPlayedWorkspaceRibbonsIntro()) {
      root.dataset.phase = PHASE.STILL;
      return undefined;
    }

    whenSplashDone().then(() => {
      if (isCancelled) return;
      root.dataset.phase = claimWorkspaceRibbonsIntro()
        ? PHASE.DRAWING
        : PHASE.STILL;
    });
    return () => {
      isCancelled = true;
    };
  }, []);

  return (
    <div ref={rootRef} className={styles.root} aria-hidden="true">
      <RibbonBackdrop
        gradientId="servus-workspace-ribbons"
        className={styles.backdrop}
        ribbonClassName={styles.ribbon}
      />
    </div>
  );
}
