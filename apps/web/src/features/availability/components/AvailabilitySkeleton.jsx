import {
  Skeleton,
  SkeletonRegion,
  SkeletonRow,
  SkeletonStack,
  repeat,
} from "@/components/ui/Skeleton";
import styles from "./AvailabilityView.module.css";

export function AvailabilitySkeleton() {
  return (
    <SkeletonRegion label="Carregando sua disponibilidade" gap="1.5rem">
      <section className={styles.card} aria-hidden="true">
        <SkeletonStack gap="20px">
          <SkeletonStack gap="8px">
            <Skeleton width={180} height={18} />
            <Skeleton width="min(100%, 320px)" height={12} />
          </SkeletonStack>
          <SkeletonStack gap="10px">
            {repeat(7).map((index) => (
              <SkeletonRow key={index} gap="10px">
                <Skeleton width={38} height={14} />
                <SkeletonRow gap="10px" grow>
                  <Skeleton
                    width="calc((100% - 20px) / 3)"
                    height={40}
                    radius={10}
                  />
                  <Skeleton
                    width="calc((100% - 20px) / 3)"
                    height={40}
                    radius={10}
                  />
                  <Skeleton
                    width="calc((100% - 20px) / 3)"
                    height={40}
                    radius={10}
                  />
                </SkeletonRow>
              </SkeletonRow>
            ))}
          </SkeletonStack>
        </SkeletonStack>
      </section>
      <section className={styles.card} aria-hidden="true">
        <SkeletonStack gap="14px">
          <Skeleton width={150} height={18} />
          <Skeleton height={44} radius={10} />
          <Skeleton height={44} radius={10} />
        </SkeletonStack>
      </section>
    </SkeletonRegion>
  );
}
