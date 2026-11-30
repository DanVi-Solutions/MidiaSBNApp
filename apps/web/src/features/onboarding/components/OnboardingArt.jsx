import Image from "next/image";
import styles from "./OnboardingArt.module.css";

const ART_SIZE = 720;
const LAYERS = ["main", "floats"];

export function OnboardingArt({ steps, activeStep }) {
  return (
    <div className={styles.stage} aria-hidden="true">
      <span className={styles.halo} />
      {steps.map((step) => (
        <div
          key={step}
          data-active={step === activeStep}
          className={styles.scene}
        >
          {LAYERS.map((layer) => (
            <Image
              key={layer}
              src={`/onboarding/${step}-${layer}.webp`}
              alt=""
              width={ART_SIZE}
              height={ART_SIZE}
              unoptimized
              loading="eager"
              draggable={false}
              className={`${styles.layer} ${styles[layer]}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
