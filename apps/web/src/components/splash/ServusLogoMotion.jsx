import {
  MARK_BLOCKS,
  MARK_SIZE,
  WORDMARK_BOX,
  WORDMARK_LETTERS,
} from "@/components/brand/servusBrand";
import styles from "./BrandSplash.module.css";

const VIEW_SIZE = 240;
const WORD_SCALE = 40 / 44;
const WORD_BASELINE = 236;

const wordLeft =
  (VIEW_SIZE - WORDMARK_BOX.width * WORD_SCALE) / 2 -
  WORDMARK_BOX.x * WORD_SCALE;

const [leftHead, rightHead, leftBody, rightBody] = MARK_BLOCKS;
const PEOPLE = [
  { head: leftHead, body: leftBody },
  { head: rightHead, body: rightBody },
];

const percent = (value, total) => `${(value / total) * 100}%`;

function dayStyle(block, person) {
  return {
    left: percent(block.x, MARK_SIZE.width),
    top: percent(block.y, MARK_SIZE.height),
    width: percent(block.width, MARK_SIZE.width),
    height: percent(block.height, MARK_SIZE.height),
    "--person": person,
    "--day": MARK_BLOCKS.indexOf(block),
  };
}

function CalendarDay({ block, person, partClassName }) {
  return (
    <div className={styles.day} style={dayStyle(block, person)}>
      <div className={partClassName} />
    </div>
  );
}

export function ServusLogoMotion() {
  return (
    <div className={styles.logo}>
      <div className={styles.mark}>
        {PEOPLE.map(({ head, body }, person) => (
          <div key={person} className={styles.person}>
            <CalendarDay
              block={head}
              person={person}
              partClassName={styles.head}
            />
            <CalendarDay
              block={body}
              person={person}
              partClassName={styles.body}
            />
          </div>
        ))}
      </div>
      <svg
        className={styles.wordmark}
        viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
      >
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
    </div>
  );
}
