import {
  Skeleton,
  SkeletonRegion,
  SkeletonRow,
  SkeletonStack,
  repeat,
} from "@/components/ui/Skeleton";
import styles from "./ParticipantsView.module.css";

export function ParticipantsSkeleton() {
  return (
    <SkeletonRegion label="Carregando participantes">
      <div className={styles.tableWrapper} aria-hidden="true">
        <div className={styles.skeletonHeader}>
          <Skeleton width={90} height={10} />
        </div>
        {repeat(6).map((index) => (
          <div key={index} className={styles.skeletonRow}>
            <SkeletonRow gap="12px" className={styles.skeletonIdentity}>
              <Skeleton width={34} height={34} radius={999} />
              <SkeletonStack gap="6px">
                <Skeleton width={130} height={12} />
                <Skeleton width={70} height={10} />
              </SkeletonStack>
            </SkeletonRow>
            <Skeleton width={64} height={22} radius={999} />
            <Skeleton width={110} height={12} />
            <Skeleton width={62} height={22} radius={999} />
            <SkeletonRow gap="10px" className={styles.skeletonActions}>
              <Skeleton width={20} height={20} radius={6} />
              <Skeleton width={20} height={20} radius={6} />
              <Skeleton width={20} height={20} radius={6} />
            </SkeletonRow>
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}
