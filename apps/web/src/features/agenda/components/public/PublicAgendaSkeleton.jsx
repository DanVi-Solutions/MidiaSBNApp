import {
  Skeleton,
  SkeletonRegion,
  SkeletonRow,
  SkeletonStack,
  TONE,
  repeat,
} from "@/components/ui/Skeleton";
import styles from "./PublicAgendaView.module.css";

export function PublicAgendaSkeleton() {
  return (
    <SkeletonRegion label="Carregando a agenda">
      <div className={styles.calendarLayout} aria-hidden="true">
        <section className={styles.calendarPanel}>
          <SkeletonStack gap="18px">
            <SkeletonRow spread>
              <Skeleton
                tone={TONE.INVERSE}
                width={40}
                height={40}
                radius={12}
              />
              <Skeleton tone={TONE.INVERSE} width={150} height={20} />
              <Skeleton
                tone={TONE.INVERSE}
                width={40}
                height={40}
                radius={12}
              />
            </SkeletonRow>
            <div className={styles.calendarGrid}>
              {repeat(35).map((index) => (
                <Skeleton
                  key={index}
                  tone={TONE.INVERSE}
                  height={46}
                  radius={14}
                />
              ))}
            </div>
          </SkeletonStack>
        </section>
        <section className={styles.dayPanel}>
          <SkeletonStack gap="18px">
            <Skeleton tone={TONE.INVERSE} width={230} height={22} />
            {repeat(2).map((index) => (
              <SkeletonRow key={index} gap="16px">
                <Skeleton
                  tone={TONE.INVERSE}
                  width={46}
                  height={40}
                  radius={8}
                />
                <SkeletonStack gap="8px">
                  <Skeleton tone={TONE.INVERSE} width={180} height={15} />
                  <Skeleton tone={TONE.INVERSE} width={110} height={11} />
                </SkeletonStack>
              </SkeletonRow>
            ))}
          </SkeletonStack>
        </section>
      </div>
    </SkeletonRegion>
  );
}
