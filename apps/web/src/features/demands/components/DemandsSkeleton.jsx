import {
  Skeleton,
  SkeletonRegion,
  SkeletonRow,
  SkeletonStack,
  repeat,
} from "@/components/ui/Skeleton";
import styles from "./DemandsView.module.css";

export function DemandsSkeleton() {
  return (
    <SkeletonRegion label="Carregando demandas">
      <div className={styles.grid}>
        {repeat(6).map((index) => (
          <article key={index} className={styles.card} aria-hidden="true">
            <SkeletonStack gap="16px">
              <SkeletonRow spread>
                <Skeleton width={96} height={22} radius={999} />
                <SkeletonRow gap="10px">
                  <Skeleton width={18} height={18} radius={5} />
                  <Skeleton width={18} height={18} radius={5} />
                </SkeletonRow>
              </SkeletonRow>
              <Skeleton width="75%" height={17} />
              <SkeletonRow gap="10px">
                <Skeleton width={30} height={30} radius={999} />
                <SkeletonStack gap="6px">
                  <Skeleton width={110} height={11} />
                  <Skeleton width={72} height={9} />
                </SkeletonStack>
              </SkeletonRow>
              <Skeleton width={150} height={12} />
              <Skeleton height={36} radius={8} />
            </SkeletonStack>
          </article>
        ))}
      </div>
    </SkeletonRegion>
  );
}
