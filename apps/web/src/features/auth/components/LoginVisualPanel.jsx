import Image from "next/image";
import { LoginRibbons } from "./LoginRibbons";
import styles from "./LoginVisualPanel.module.css";

export function LoginVisualPanel() {
  return (
    <section className={styles.panel} aria-label="Identidade visual Servus">
      <div className={styles.plusGrid} aria-hidden="true" />
      <div className={styles.ribbonsLayer} aria-hidden="true">
        <LoginRibbons />
      </div>

      <div className={styles.logoStage}>
        <Image
          src="/brand/servusLogo.svg"
          alt="Servus"
          width={1498}
          height={481}
          priority
          className={styles.logoImage}
        />
      </div>
    </section>
  );
}
