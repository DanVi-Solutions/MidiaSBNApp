import {
  Skeleton,
  SkeletonRegion,
  SkeletonRow,
  SkeletonStack,
  repeat,
} from "@/components/ui/Skeleton";
import styles from "./RecurringEventsView.module.css";

export function RecurringEventsSkeleton() {
  return (
    <SkeletonRegion label="Carregando cultos modelos">
      <section className={styles.grid} aria-hidden="true">
        {repeat(4).map((index) => (
          <article key={index} className={styles.card}>
            <SkeletonStack gap="16px">
              <SkeletonRow spread>
                <Skeleton width={120} height={22} radius={999} />
                <SkeletonRow gap="10px">
                  <Skeleton width={18} height={18} radius={5} />
                  <Skeleton width={18} height={18} radius={5} />
                </SkeletonRow>
              </SkeletonRow>
              <Skeleton width="60%" height={18} />
              <Skeleton width={90} height={22} radius={999} />
              <SkeletonRow gap="8px">
                <Skeleton width={58} height={28} radius={8} />
                <Skeleton width={58} height={28} radius={8} />
                <Skeleton width={58} height={28} radius={8} />
              </SkeletonRow>
            </SkeletonStack>
          </article>
        ))}
      </section>
    </SkeletonRegion>
  );
}
