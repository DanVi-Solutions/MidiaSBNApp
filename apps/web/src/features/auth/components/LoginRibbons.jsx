"use client";

import { useEffect, useRef } from "react";
import { createRandomRibbon } from "@/components/ribbons/randomRibbonPath";
import { whenSplashDone } from "@/lib/brandSplash";
import styles from "./LoginVisualPanel.module.css";

const RIBBON_OPACITY = 0.75;
const RIBBON_COUNT = 3;
const STATIC_RIBBON_COUNT = 2;
const MAX_FRAME_SECONDS = 0.05;
const RESIZE_TOLERANCE_PX = 24;

const between = (min, max) => min + Math.random() * (max - min);
const ease = (progress) => (1 - Math.cos(Math.PI * progress)) / 2;

function measureScene(canvas) {
  const { width, height } = canvas.getBoundingClientRect();
  const scale = Math.max(width / 2000, height / 1493);
  return { width, height, thickness: Math.max(30, 130 * scale) };
}

function prepareContext(canvas, { width, height }) {
  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);

  const context = canvas.getContext("2d");
  const colors = window.getComputedStyle(canvas);
  const gradient = context.createLinearGradient(0, 0, width, 0);
  gradient.addColorStop(0, colors.getPropertyValue("--ribbon-from").trim());
  gradient.addColorStop(1, colors.getPropertyValue("--ribbon-to").trim());

  context.setTransform(density, 0, 0, density, 0, 0);
  context.globalAlpha = RIBBON_OPACITY;
  context.lineJoin = "round";
  context.strokeStyle = gradient;
  return context;
}

function createRibbon(scene, others, delay) {
  const avoidEdges = others.filter(Boolean).map((other) => other.edge);
  const thickness = scene.thickness * between(0.8, 1.1);
  const { edge, path, length } = createRandomRibbon({
    ...scene,
    thickness,
    avoidEdges,
  });
  const speed = ((scene.width + scene.height) / 2) * between(0.4, 0.62);
  const drawing = Math.max(2.4, length / speed);
  const holding = between(0.4, 2.2);
  const undoing = drawing * between(0.65, 0.95);
  return {
    edge,
    path,
    length,
    thickness,
    drawing,
    holding,
    undoing,
    age: -delay,
  };
}

function visibleFraction({ age, drawing, holding, undoing }) {
  if (age <= 0) return 0;
  if (age < drawing) return ease(age / drawing);
  if (age < drawing + holding) return 1;
  return 1 - ease(Math.min(1, (age - drawing - holding) / undoing));
}

const isFinished = ({ age, drawing, holding, undoing }) =>
  age >= drawing + holding + undoing;

function paint(context, scene, ribbons) {
  context.clearRect(0, 0, scene.width, scene.height);
  for (const ribbon of ribbons) {
    const visible = visibleFraction(ribbon) * ribbon.length;
    if (visible <= 0) continue;
    context.lineWidth = ribbon.thickness;
    context.setLineDash([visible, ribbon.length * 2]);
    context.stroke(ribbon.path);
  }
}

function createAnimation(canvas) {
  let scene = measureScene(canvas);
  let context = null;
  let ribbons = [];
  let frameId = null;
  let lastTime = 0;

  function populate(count) {
    ribbons = [];
    for (let i = 0; i < count; i += 1) {
      ribbons.push(createRibbon(scene, ribbons, i * between(1.1, 2.2)));
    }
  }

  function tick(time) {
    const elapsed = Math.min(MAX_FRAME_SECONDS, (time - lastTime) / 1000);
    lastTime = time;
    ribbons.forEach((ribbon, index) => {
      ribbon.age += elapsed;
      if (isFinished(ribbon)) {
        ribbons[index] = createRibbon(scene, ribbons, between(0.2, 1.8));
      }
    });
    paint(context, scene, ribbons);
    frameId = window.requestAnimationFrame(tick);
  }

  const animation = {
    pause() {
      window.cancelAnimationFrame(frameId);
      frameId = null;
    },
    resume() {
      if (frameId !== null || !context) return;
      lastTime = performance.now();
      frameId = window.requestAnimationFrame(tick);
    },
    start({ still }) {
      animation.pause();
      scene = measureScene(canvas);
      if (!scene.width || !scene.height) return;
      context = prepareContext(canvas, scene);
      populate(still ? STATIC_RIBBON_COUNT : RIBBON_COUNT);
      if (still) {
        ribbons.forEach((ribbon) => (ribbon.age = ribbon.drawing));
        paint(context, scene, ribbons);
      } else {
        animation.resume();
      }
    },
    wasResized() {
      const { width, height } = measureScene(canvas);
      return (
        Math.abs(width - scene.width) > RESIZE_TOLERANCE_PX ||
        Math.abs(height - scene.height) > RESIZE_TOLERANCE_PX
      );
    },
  };
  return animation;
}

export function LoginRibbons() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const animation = createAnimation(canvas);
    const listeners = new AbortController();
    const { signal } = listeners;
    let isStarted = false;

    const start = () => {
      if (signal.aborted) return;
      isStarted = true;
      animation.start({ still: reducedMotion.matches });
    };

    const resizeObserver = new ResizeObserver(() => {
      if (isStarted && animation.wasResized()) start();
    });

    whenSplashDone().then(start);
    resizeObserver.observe(canvas);
    reducedMotion.addEventListener("change", start, { signal });
    document.addEventListener(
      "visibilitychange",
      () => {
        if (!isStarted || reducedMotion.matches) return;
        if (document.hidden) animation.pause();
        else animation.resume();
      },
      { signal },
    );

    return () => {
      listeners.abort();
      resizeObserver.disconnect();
      animation.pause();
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.ribbons} />;
}
