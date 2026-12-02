import {
  Skeleton,
  SkeletonRegion,
  SkeletonRow,
  SkeletonStack,
  TONE,
  repeat,
} from "@/components/ui/Skeleton";
import styles from "./MonthlyScheduleView.module.css";

export function ScheduleSkeleton() {
  return (
    <SkeletonRegion label="Carregando escalas">
      {repeat(3).map((index) => (
        <article key={index} className={styles.eventCard} aria-hidden="true">
          <div className={styles.eventDateColumn}>
            <SkeletonStack gap="7px" className={styles.skeletonDate}>
              <Skeleton tone={TONE.INVERSE} width={46} height={32} radius={8} />
              <Skeleton tone={TONE.INVERSE} width={30} height={10} />
              <Skeleton tone={TONE.INVERSE} width={54} height={8} />
            </SkeletonStack>
          </div>
          <div className={styles.eventBody}>
            <SkeletonStack gap="18px">
              <SkeletonRow spread>
                <SkeletonStack gap="9px">
                  <Skeleton width={52} height={10} />
                  <Skeleton width={160} height={18} />
                </SkeletonStack>
                <Skeleton width={78} height={24} radius={999} />
              </SkeletonRow>
              <SkeletonRow gap="18px">
                <Skeleton width={58} height={12} />
                <Skeleton width={96} height={12} />
              </SkeletonRow>
              <Skeleton width={230} height={54} radius={12} />
              <SkeletonRow end gap="10px">
                <Skeleton width={78} height={32} radius={8} />
                <Skeleton width={78} height={32} radius={8} />
              </SkeletonRow>
            </SkeletonStack>
          </div>
        </article>
      ))}
    </SkeletonRegion>
  );
}
