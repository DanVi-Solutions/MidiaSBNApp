import {
  Skeleton,
  SkeletonRegion,
  SkeletonRow,
  SkeletonStack,
  TONE,
  repeat,
} from "@/components/ui/Skeleton";
import styles from "./AgendaView.module.css";

export function AgendaSkeleton() {
  return (
    <SkeletonRegion label="Carregando a agenda" gap="1.25rem">
      <div className={styles.toolbar} aria-hidden="true">
        <SkeletonRow gap="10px">
          <Skeleton width="min(100%, 420px)" height={42} radius={10} />
          <Skeleton width={150} height={42} radius={10} />
          <Skeleton width={170} height={42} radius={10} />
        </SkeletonRow>
      </div>
      <SkeletonRow spread>
        <Skeleton width={180} height={18} />
        <Skeleton width={72} height={34} radius={10} />
      </SkeletonRow>
      {repeat(3).map((index) => (
        <article key={index} className={styles.agendaCard} aria-hidden="true">
          <div className={styles.dateColumn}>
            <SkeletonStack gap="7px" className={styles.skeletonDate}>
              <Skeleton tone={TONE.INVERSE} width={46} height={32} radius={8} />
              <Skeleton tone={TONE.INVERSE} width={30} height={10} />
              <Skeleton tone={TONE.INVERSE} width={54} height={8} />
            </SkeletonStack>
          </div>
          <div className={styles.cardBody}>
            <SkeletonStack gap="14px">
              <Skeleton width={200} height={18} />
              <SkeletonRow gap="18px">
                <Skeleton width={58} height={12} />
                <Skeleton width={110} height={12} />
              </SkeletonRow>
              <SkeletonRow gap="8px">
                <Skeleton width={70} height={24} radius={999} />
                <Skeleton width={84} height={24} radius={999} />
              </SkeletonRow>
            </SkeletonStack>
          </div>
        </article>
      ))}
    </SkeletonRegion>
  );
}
