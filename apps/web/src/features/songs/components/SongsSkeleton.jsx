import {
  Skeleton,
  SkeletonRegion,
  SkeletonRow,
  SkeletonStack,
  repeat,
} from "@/components/ui/Skeleton";
import styles from "./SongsView.module.css";

export function SongsSkeleton() {
  return (
    <SkeletonRegion label="Carregando músicas do próximo culto">
      <article className={styles.setlistCard} aria-hidden="true">
        <SkeletonStack gap="22px" className={styles.skeletonBody}>
          <SkeletonRow gap="14px">
            <Skeleton width={58} height={62} radius={12} />
            <SkeletonStack gap="8px">
              <Skeleton width={190} height={18} />
              <Skeleton width={120} height={12} />
            </SkeletonStack>
          </SkeletonRow>
          <SkeletonStack gap="14px">
            {repeat(4).map((index) => (
              <SkeletonRow key={index} gap="14px">
                <Skeleton width={14} height={14} radius={4} />
                <Skeleton width={46} height={46} radius={10} />
                <SkeletonStack gap="7px">
                  <Skeleton width={170} height={13} />
                  <Skeleton width={100} height={10} />
                </SkeletonStack>
              </SkeletonRow>
            ))}
          </SkeletonStack>
        </SkeletonStack>
      </article>
    </SkeletonRegion>
  );
}
