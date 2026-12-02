import styles from "./Skeleton.module.css";

export const TONE = Object.freeze({ INVERSE: "inverse" });

const join = (...names) => names.filter(Boolean).join(" ");

export function Skeleton({
  width = "100%",
  height = 12,
  radius = 6,
  tone,
  inline = false,
  className,
}) {
  return (
    <span
      className={join(
        styles.bone,
        tone === TONE.INVERSE && styles.inverse,
        inline && styles.inline,
        className,
      )}
      style={{ width, height, borderRadius: radius }}
    />
  );
}

export function SkeletonStack({ gap, className, children }) {
  return (
    <div className={join(styles.stack, className)} style={{ "--gap": gap }}>
      {children}
    </div>
  );
}

export function SkeletonRow({ gap, spread, end, grow, className, children }) {
  return (
    <div
      className={join(
        styles.row,
        spread && styles.spread,
        end && styles.end,
        grow && styles.grow,
        className,
      )}
      style={{ "--gap": gap }}
    >
      {children}
    </div>
  );
}

export function SkeletonRegion({ label, gap, className, children }) {
  return (
    <div
      className={join(styles.region, className)}
      style={{ "--gap": gap }}
      role="status"
      aria-busy="true"
    >
      <span className="visually-hidden">{label}</span>
      {children}
    </div>
  );
}

export const repeat = (count) => Array.from({ length: count }, (_, i) => i);
