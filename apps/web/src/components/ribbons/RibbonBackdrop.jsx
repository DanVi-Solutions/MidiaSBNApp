import {
  RIBBONS,
  RIBBON_ARTBOARD,
  RIBBON_THICKNESS,
} from "@/components/ribbons/brandRibbons";

export function RibbonBackdrop({ gradientId, className, ribbonClassName }) {
  return (
    <svg
      className={className}
      viewBox={`0 0 ${RIBBON_ARTBOARD.width} ${RIBBON_ARTBOARD.height}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <linearGradient
        id={gradientId}
        gradientUnits="userSpaceOnUse"
        x2={RIBBON_ARTBOARD.width}
      >
        <stop style={{ stopColor: "var(--ribbon-from)" }} />
        <stop offset="1" style={{ stopColor: "var(--ribbon-to)" }} />
      </linearGradient>
      {RIBBONS.map((path, index) => (
        <path
          key={path}
          d={path}
          pathLength="1"
          fill="none"
          strokeWidth={RIBBON_THICKNESS}
          stroke={`url(#${gradientId})`}
          style={{ "--i": index }}
          className={ribbonClassName}
        />
      ))}
    </svg>
  );
}
