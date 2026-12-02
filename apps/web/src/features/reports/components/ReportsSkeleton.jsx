import {
  Skeleton,
  SkeletonRegion,
  SkeletonRow,
  SkeletonStack,
  TONE,
  repeat,
} from "@/components/ui/Skeleton";
import styles from "./ReportsView.module.css";

const BAR_HEIGHTS = ["38%", "72%", "55%"];

function KpiSkeleton({ isDark }) {
  const tone = isDark ? TONE.INVERSE : undefined;
  return (
    <article
      className={`${styles.kpiCard} ${isDark ? styles.kpiCardDark : ""}`}
      aria-hidden="true"
    >
      <SkeletonStack gap="14px">
        <SkeletonRow spread>
          <Skeleton tone={tone} width={120} height={12} />
          <Skeleton tone={tone} width={26} height={26} radius={8} />
        </SkeletonRow>
        <Skeleton tone={tone} width={70} height={30} radius={8} />
        <Skeleton tone={tone} width="80%" height={10} />
      </SkeletonStack>
    </article>
  );
}

export function ReportsSkeleton() {
  return (
    <SkeletonRegion label="Carregando indicadores" gap="1rem">
      <section className={styles.kpiGrid}>
        <KpiSkeleton isDark />
        <KpiSkeleton />
        <KpiSkeleton />
      </section>
      <div className={styles.analyticsGrid} aria-hidden="true">
        <section className={styles.panelCard}>
          <SkeletonStack gap="22px">
            <SkeletonStack gap="8px">
              <Skeleton width={90} height={10} />
              <Skeleton width={170} height={16} />
            </SkeletonStack>
            <SkeletonRow gap="18%" className={styles.skeletonBars}>
              {BAR_HEIGHTS.map((height) => (
                <Skeleton key={height} width={36} height={height} radius={8} />
              ))}
            </SkeletonRow>
          </SkeletonStack>
        </section>
        <section className={styles.panelCard}>
          <ReportsListSkeleton />
        </section>
      </div>
    </SkeletonRegion>
  );
}

export function ReportsListSkeleton() {
  return (
    <SkeletonStack gap="18px">
      <SkeletonStack gap="8px">
        <Skeleton width={90} height={10} />
        <Skeleton width={170} height={16} />
      </SkeletonStack>
      {repeat(3).map((index) => (
        <SkeletonStack key={index} gap="8px">
          <SkeletonRow spread>
            <Skeleton width={120} height={12} />
            <Skeleton width={56} height={10} />
          </SkeletonRow>
          <Skeleton height={6} radius={999} />
        </SkeletonStack>
      ))}
    </SkeletonStack>
  );
}
