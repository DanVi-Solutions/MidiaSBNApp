import {
  BRAND_BLUE,
  LOCKUP_LETTERS,
  LOCKUP_SIZE,
  MARK_BLOCKS,
} from "@/components/brand/servusBrand";

export function ServusLockup({ className, wordClassName }) {
  return (
    <svg
      className={className}
      viewBox={`0 0 ${LOCKUP_SIZE.width} ${LOCKUP_SIZE.height}`}
      role="img"
      aria-label="Servus"
    >
      <g fill={BRAND_BLUE}>
        {MARK_BLOCKS.map((block) => (
          <rect
            key={`${block.x}-${block.y}`}
            x={block.x}
            y={block.y}
            width={block.width}
            height={block.height}
            rx={block.radius}
          />
        ))}
      </g>
      <g className={wordClassName} fill="currentColor">
        {LOCKUP_LETTERS.map((path) => (
          <path key={path} d={path} />
        ))}
      </g>
    </svg>
  );
}
