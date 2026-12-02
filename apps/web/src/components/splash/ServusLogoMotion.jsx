import {
  BRAND_BLUE,
  MARK_BLOCKS,
  MARK_SIZE,
  WORDMARK_BOX,
  WORDMARK_LETTERS,
} from "@/components/brand/servusBrand";
import styles from "./BrandSplash.module.css";

const VIEW_SIZE = 240;
const MARK_SCALE = 1.3;
const WORD_SCALE = 40 / 44;
const WORD_BASELINE = 236;
const MERGE_SHIFT = 10;
const GLOW_INSET = 8;
const GLOW_FILTER_ID = "servus-splash-cross-glow";

const markLeft = (VIEW_SIZE - MARK_SIZE.width * MARK_SCALE) / 2;
const wordLeft =
  (VIEW_SIZE - WORDMARK_BOX.width * WORD_SCALE) / 2 -
  WORDMARK_BOX.x * WORD_SCALE;

const [topLeft, topRight, bottomLeft] = MARK_BLOCKS;
const columnGap = {
  x: topLeft.width,
  width: topRight.x - topLeft.width,
};
const rowGap = {
  y: topLeft.height,
  height: bottomLeft.y - topLeft.height,
};

const towardCenter = (block) => ({
  "--dx": `${block.x === 0 ? MERGE_SHIFT : -MERGE_SHIFT}px`,
  "--dy": `${block.y === 0 ? MERGE_SHIFT : -MERGE_SHIFT}px`,
});

export function ServusLogoMotion() {
  return (
    <svg className={styles.logo} viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}>
      <g transform={`translate(${markLeft} 0) scale(${MARK_SCALE})`}>
        <filter
          id={GLOW_FILTER_ID}
          x="-30%"
          y="-30%"
          width="160%"
          height="160%"
        >
          <feGaussianBlur stdDeviation="5" result="halo" />
          <feMerge>
            <feMergeNode in="halo" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <g
          className={styles.crossGlow}
          fill="#e4efff"
          filter={`url(#${GLOW_FILTER_ID})`}
        >
          <rect
            x={columnGap.x + 3}
            y={GLOW_INSET}
            width={columnGap.width - 6}
            height={MARK_SIZE.height - GLOW_INSET * 2}
            rx="3"
          />
          <rect
            x={GLOW_INSET}
            y={rowGap.y + 3}
            width={MARK_SIZE.width - GLOW_INSET * 2}
            height={rowGap.height - 6}
            rx="3"
          />
        </g>
        <g className={styles.mark} fill={BRAND_BLUE}>
          <rect
            className={styles.core}
            x={columnGap.x - 4}
            y={rowGap.y - 4}
            width={columnGap.width + 8}
            height={rowGap.height + 8}
          />
          {MARK_BLOCKS.map((block) => (
            <rect
              key={`${block.x}-${block.y}`}
              className={styles.block}
              style={towardCenter(block)}
              x={block.x}
              y={block.y}
              width={block.width}
              height={block.height}
              rx={block.radius}
            />
          ))}
        </g>
      </g>
      <g
        className={styles.word}
        transform={`translate(${wordLeft} ${WORD_BASELINE}) scale(${WORD_SCALE})`}
      >
        {WORDMARK_LETTERS.map((path, index) => (
          <path
            key={path}
            d={path}
            className={styles.letter}
            style={{ "--i": index }}
          />
        ))}
      </g>
    </svg>
  );
}
