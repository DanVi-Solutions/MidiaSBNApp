import {
  BACK_BAND,
  BACK_BAND_STROKE,
  BRAND_BLUE,
  CROSS_BAR,
  CROSS_SHADOW,
  CROSS_UPRIGHT,
  LETTER_SHADOW,
  LETTER_SHADOW_AREA,
  LOGO_VIEW_BOX,
  RIBBON,
  RIBBON_SHADOW,
  RIBBON_STROKE,
  UPPER_CURVE,
  UPPER_CURVE_STROKE,
  WORD_LETTERS,
} from "@/components/splash/servusLogoPaths";
import styles from "./BrandSplash.module.css";

const ID = Object.freeze({
  UPPER_MASK: "servus-splash-upper",
  BAND_MASK: "servus-splash-band",
  RIBBON_MASK: "servus-splash-ribbon",
  CROSS_SHADOW: "servus-splash-cross-shadow",
  RIBBON_SHADOW: "servus-splash-ribbon-shadow",
  LETTER_SHADOW: "servus-splash-letter-shadow",
  LETTER_SHADOW_AREA: "servus-splash-letter-shadow-area",
});

const url = (id) => `url(#${id})`;

function ShadowGradient({ id, points, color, opacity = 1 }) {
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" {...points}>
      <stop stopColor={color} stopOpacity={opacity} />
      <stop offset="1" stopColor={color} stopOpacity="0" />
    </linearGradient>
  );
}

function DrawMask({ id, stroke, className }) {
  return (
    <mask
      id={id}
      maskUnits="userSpaceOnUse"
      x="-40"
      y="-40"
      width="640"
      height="580"
    >
      <path
        d={stroke}
        pathLength="1"
        className={`${styles.drawStroke} ${className}`}
      />
    </mask>
  );
}

export function ServusLogoMotion() {
  return (
    <svg className={styles.logo} viewBox={LOGO_VIEW_BOX}>
      <defs>
        <DrawMask
          id={ID.UPPER_MASK}
          stroke={UPPER_CURVE_STROKE}
          className={styles.drawUpper}
        />
        <DrawMask
          id={ID.BAND_MASK}
          stroke={BACK_BAND_STROKE}
          className={styles.drawBand}
        />
        <DrawMask
          id={ID.RIBBON_MASK}
          stroke={RIBBON_STROKE}
          className={styles.drawRibbon}
        />
        <ShadowGradient
          id={ID.CROSS_SHADOW}
          points={CROSS_SHADOW}
          color="#0a2673"
        />
        <ShadowGradient
          id={ID.RIBBON_SHADOW}
          points={RIBBON_SHADOW}
          color="#0a287d"
        />
        <ShadowGradient
          id={ID.LETTER_SHADOW}
          points={LETTER_SHADOW}
          color="#24509e"
          opacity={0.76}
        />
        <clipPath id={ID.LETTER_SHADOW_AREA}>
          <path d={LETTER_SHADOW_AREA} />
        </clipPath>
      </defs>

      <g className={styles.word}>
        {WORD_LETTERS.map((path, index) => (
          <g key={path} className={styles.letter} style={{ "--i": index }}>
            <path d={path} />
            {index === 0 && (
              <path
                d={path}
                fill={url(ID.LETTER_SHADOW)}
                clipPath={url(ID.LETTER_SHADOW_AREA)}
              />
            )}
          </g>
        ))}
      </g>

      <g className={styles.symbol} fill={BRAND_BLUE}>
        <g mask={url(ID.UPPER_MASK)}>
          <path d={UPPER_CURVE} />
        </g>
        <g mask={url(ID.BAND_MASK)}>
          <path d={BACK_BAND} />
          <path d={BACK_BAND} fill={url(ID.CROSS_SHADOW)} />
          <path d={BACK_BAND} fill={url(ID.RIBBON_SHADOW)} />
        </g>
        <path d={CROSS_UPRIGHT} className={styles.crossUpright} />
        <path d={CROSS_BAR} className={styles.crossBar} />
        <g mask={url(ID.RIBBON_MASK)}>
          <path d={RIBBON} />
        </g>
      </g>
    </svg>
  );
}
