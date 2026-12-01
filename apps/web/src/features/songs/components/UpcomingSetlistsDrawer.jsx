"use client";

import { useEffect, useId, useRef } from "react";
import { CheckIcon, ClockIcon, CloseIcon } from "@/components/ui/icons";
import {
  APP_TIME_ZONE,
  extractDateAndTimeInZone,
  formatScheduleDateDisplay,
} from "@/features/schedules/utils/scheduleDates";
import {
  clearRightDrawerAttrs,
  closeAnimatedRightDrawer,
  openRightDrawer,
  setupRightDrawerOutsideCollapse,
  shouldIgnoreRightDrawerClose,
} from "@/lib/rightDrawer";
import styles from "./SongsView.module.css";

export function UpcomingSetlistsDrawer({
  schedules = [],
  selectedScheduleId = "",
  onSelectSchedule,
  onClose,
}) {
  const drawerTitleId = useId();
  const dialogRef = useRef(null);
  const closeBtnRef = useRef(null);
  const isCleaningUpRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    isCleaningUpRef.current = false;
    openRightDrawer(dialog);
    const rafId = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      isCleaningUpRef.current = true;
      clearRightDrawerAttrs(dialog);
      dialog.removeAttribute("data-closing");
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  useEffect(() => {
    return setupRightDrawerOutsideCollapse(dialogRef.current, {
      canCollapse: () => true,
    });
  }, []);

  const handleDialogClose = () => {
    const dialog = dialogRef.current;
    if (
      !dialog ||
      isCleaningUpRef.current ||
      shouldIgnoreRightDrawerClose(dialog)
    ) {
      return;
    }
    dialog.returnValue = "";
    onClose?.();
  };

  const handlePick = async (scheduleId) => {
    onSelectSchedule?.(scheduleId);
    await closeAnimatedRightDrawer(dialogRef.current);
  };

  return (
    <dialog
      ref={dialogRef}
      data-side-drawer="right"
      aria-labelledby={drawerTitleId}
      className={styles.drawerDialog}
      onCancel={(event) => {
        if (event.cancelable) {
          event.preventDefault();
          closeAnimatedRightDrawer(dialogRef.current);
        }
      }}
      onClose={handleDialogClose}
    >
      <div className={styles.drawerHeader}>
        <div>
          <p className={styles.drawerEyebrow}>REPERTÓRIO DOS CULTOS</p>
          <h2 id={drawerTitleId} className={styles.drawerTitle}>
            Próximos setlists
          </h2>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          aria-label="Fechar painel"
          className={styles.drawerCloseButton}
          onClick={() => closeAnimatedRightDrawer(dialogRef.current)}
        >
          <CloseIcon />
        </button>
      </div>

      <div className={styles.drawerBody}>
        <p className={styles.upcomingDrawerIntro}>
          Selecione um dos próximos cultos com músicas registradas para conferir
          o repertório completo.
        </p>

        {schedules.length === 0 ? (
          <p className={styles.copyEmptyNote}>
            Nenhum setlist cadastrado nos próximos cultos.
          </p>
        ) : (
          <ul className={styles.upcomingList}>
            {schedules.map((schedule) => {
              const { dateIso, time } = extractDateAndTimeInZone(
                schedule.scheduleAt,
                APP_TIME_ZONE
              );
              const display = formatScheduleDateDisplay(dateIso);
              const songsCount = schedule.songs?.length ?? 0;
              const isSelected = schedule.id === selectedScheduleId;

              return (
                <li key={schedule.id}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    className={`${styles.upcomingItemCard} ${
                      isSelected ? styles.upcomingItemCardSelected : ""
                    }`}
                    onClick={() => handlePick(schedule.id)}
                  >
                    <div className={styles.dateBadge} aria-hidden="true">
                      <span className={styles.dateWeekday}>
                        {display.weekdayShort}
                      </span>
                      <span className={styles.dateDay}>{display.day}</span>
                      <span className={styles.dateMonth}>
                        {display.monthShort}
                      </span>
                    </div>

                    <div className={styles.upcomingItemMeta}>
                      <span className={styles.upcomingItemTitle}>
                        {schedule.name}
                      </span>
                      <span className={styles.upcomingItemSub}>
                        <ClockIcon />
                        <span>
                          {display.fullDateLabel} às {time}
                        </span>
                      </span>
                      <span className={styles.songCountBadge}>
                        {songsCount}{" "}
                        {songsCount === 1 ? "música" : "músicas"}
                      </span>
                    </div>

                    {isSelected && (
                      <span
                        className={styles.upcomingItemCheck}
                        aria-hidden="true"
                      >
                        <CheckIcon />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className={styles.drawerFooter}>
        <button
          type="button"
          className={styles.drawerSubmitButton}
          onClick={() => closeAnimatedRightDrawer(dialogRef.current)}
        >
          Fechar
        </button>
      </div>
    </dialog>
  );
}
