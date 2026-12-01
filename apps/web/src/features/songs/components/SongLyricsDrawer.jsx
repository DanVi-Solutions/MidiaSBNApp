"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePrivateWorkspace } from "@/components/layout/PrivateWorkspaceContext";
import { useToast } from "@/components/ui/ToastProvider";
import {
  CheckIcon,
  CloseIcon,
  CopyIcon,
  ExternalLinkIcon,
  PencilIcon,
} from "@/components/ui/icons";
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
import { copyTextToClipboard } from "@/lib/roles";
import {
  SongCoverArt,
  formatSongDuration,
} from "./SongCoverArt";
import styles from "./SongsView.module.css";

export function SongLyricsDrawer({
  schedule = null,
  song = null,
  canManage = false,
  onClose,
}) {
  const { openWorkspaceDrawer } = usePrivateWorkspace();
  const toast = useToast();

  const drawerTitleId = useId();
  const dialogRef = useRef(null);
  const closeBtnRef = useRef(null);
  const copyTimerRef = useRef(null);
  const isCleaningUpRef = useRef(false);

  const [justCopied, setJustCopied] = useState(false);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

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

  if (!song) return null;

  const hasLyrics = Boolean(song.lyrics?.trim());
  const durationText = formatSongDuration(song.durationSeconds);
  const scheduleTitle = schedule?.title || schedule?.name || "LETRA DA MÚSICA";
  const dateLabel = schedule?.scheduleAt
    ? (() => {
        const { dateIso, time } = extractDateAndTimeInZone(
          schedule.scheduleAt,
          APP_TIME_ZONE
        );
        const info = formatScheduleDateDisplay(dateIso);
        return `${info.fullDateLabel}${time ? ` · ${time}` : ""}`;
      })()
    : schedule?.fullDateLabel
      ? `${schedule.fullDateLabel}${schedule.time ? ` · ${schedule.time}` : ""}`
      : "";

  const handleCopyLyrics = async () => {
    if (!hasLyrics) return;
    const text = `${song.title} — ${song.artist}\n\n${song.lyrics.trim()}`;
    const copied = await copyTextToClipboard(text);
    if (!copied) {
      toast.error("Não foi possível copiar a letra.");
      return;
    }

    setJustCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setJustCopied(false);
    }, 2200);
    toast.success(`Letra de "${song.title}" copiada!`);
  };

  const handleEdit = () => {
    if (!canManage || !schedule) return;
    openWorkspaceDrawer("song-picker", {
      mode: "edit",
      schedule,
      song,
    });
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
          <p className={styles.drawerEyebrow}>{scheduleTitle}</p>
          <h2 id={drawerTitleId} className={styles.drawerTitle}>
            {song.title}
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
        <div className={styles.lyricsHeroCard}>
          <SongCoverArt
            coverUrl={song.coverUrl}
            alt={`Capa de ${song.title}`}
            size="lg"
          />
          <div className={styles.lyricsHeroMeta}>
            <p className={styles.lyricsHeroArtist}>{song.artist}</p>
            {(song.album || durationText) && (
              <p className={styles.lyricsHeroSub}>
                {song.album || ""}
                {song.album && durationText ? " · " : ""}
                {durationText}
              </p>
            )}
            {(song.musicalKey || song.bpm) && (
              <div className={styles.lyricsBadgesRow}>
                {song.musicalKey && (
                  <span className={styles.keyPill}>Tom {song.musicalKey}</span>
                )}
                {song.bpm && (
                  <span className={styles.bpmPill}>{song.bpm} BPM</span>
                )}
              </div>
            )}
            {dateLabel && (
              <p className={styles.lyricsServiceMeta}>{dateLabel}</p>
            )}
          </div>
        </div>

        <div className={styles.lyricsToolbar}>
          <span className={styles.fieldLabel}>Letra completa</span>

          <div className={styles.lyricsToolbarActions}>
            {typeof song.deezerLink === "string" &&
              /^https:\/\//i.test(song.deezerLink.trim()) && (
                <a
                  href={song.deezerLink.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.deezerLinkBtn}
                >
                  <span>Ouvir no Deezer</span>
                  <ExternalLinkIcon />
                </a>
              )}
            {hasLyrics && (
              <button
                type="button"
                className={styles.copyLyricsPrimaryBtn}
                onClick={handleCopyLyrics}
              >
                {justCopied ? <CheckIcon /> : <CopyIcon />}
                <span>{justCopied ? "Letra copiada!" : "Copiar letra"}</span>
              </button>
            )}
          </div>
        </div>

        {hasLyrics ? (
          <pre className={styles.lyricsBody}>{song.lyrics}</pre>
        ) : (
          <div className={styles.emptyLyricsBox}>
            Nenhuma letra foi cadastrada para esta música ainda.
          </div>
        )}
      </div>

      <div className={styles.drawerFooter}>
        {canManage && (
          <button
            type="button"
            className={styles.drawerCancelButton}
            onClick={handleEdit}
          >
            <PencilIcon />
            <span>Editar música</span>
          </button>
        )}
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
