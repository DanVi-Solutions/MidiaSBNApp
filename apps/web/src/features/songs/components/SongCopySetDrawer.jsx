"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { usePrivateWorkspace } from "@/components/layout/PrivateWorkspaceContext";
import { useToast } from "@/components/ui/ToastProvider";
import {
  AlertCircleIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  MusicIcon,
} from "@/components/ui/icons";
import { copySongSetToSchedule } from "@/features/songs/services/songsService";
import {
  clearRightDrawerAttrs,
  closeAnimatedRightDrawer,
  openRightDrawer,
  setupRightDrawerOutsideCollapse,
  shouldIgnoreRightDrawerClose,
} from "@/lib/rightDrawer";
import styles from "./SongsView.module.css";

export function SongCopySetDrawer({
  sourceSchedule = null,
  targetSchedules = [],
  onClose,
}) {
  const { notifySchedulesChanged, notifySongsChanged } = usePrivateWorkspace();
  const toast = useToast();

  const drawerTitleId = useId();
  const dialogRef = useRef(null);
  const closeBtnRef = useRef(null);
  const isCleaningUpRef = useRef(false);

  const [selectedTargetIds, setSelectedTargetIds] = useState([]);
  const [copyMode, setCopyMode] = useState("replace");
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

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
      canCollapse: () => !isSaving,
    });
  }, [isSaving]);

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

  const sourceSongs = useMemo(
    () => (Array.isArray(sourceSchedule?.songs) ? sourceSchedule.songs : []),
    [sourceSchedule]
  );

  const availableTargets = useMemo(() => {
    const sourceId = sourceSchedule?.id;
    const seen = new Set();
    return (Array.isArray(targetSchedules) ? targetSchedules : []).filter((item) => {
      if (!item?.id || item.id === sourceId || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [sourceSchedule?.id, targetSchedules]);

  const selectedHasExistingSongs = useMemo(
    () =>
      availableTargets.some(
        (item) =>
          selectedTargetIds.includes(item.id) &&
          (item.songsCount ?? item.songs?.length ?? 0) > 0
      ),
    [availableTargets, selectedTargetIds]
  );

  const toggleTarget = (id) => {
    setSelectedTargetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    if (formError) setFormError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving || !sourceSchedule) return;

    const validTargetIds = selectedTargetIds.filter(
      (id) => id && id !== sourceSchedule.id
    );

    if (validTargetIds.length === 0) {
      setFormError("Selecione ao menos uma escala de destino para colar o set.");
      return;
    }

    setFormError("");
    setIsSaving(true);

    let successCount = 0;
    let firstError = "";
    for (const targetId of validTargetIds) {
      const res = await copySongSetToSchedule(targetId, {
        sourceScheduleId: sourceSchedule.id,
        mode: copyMode,
      });
      if (res.ok) {
        successCount += 1;
      } else if (!firstError) {
        firstError = res.error || "Não foi possível colar o set nesta escala.";
      }
    }

    setIsSaving(false);

    if (successCount === 0) {
      setFormError(firstError || "Não foi possível colar o set de músicas.");
      return;
    }

    notifySchedulesChanged();
    notifySongsChanged();
    await closeAnimatedRightDrawer(dialogRef.current);

    if (firstError) {
      toast.error(
        `Set colado em ${successCount} escala(s), mas houve falha em outra: ${firstError}`
      );
      return;
    }

    toast.success(
      `Set de ${sourceSongs.length} ${
        sourceSongs.length === 1 ? "música colado" : "músicas colado"
      } em ${successCount} ${successCount === 1 ? "escala" : "escalas"}.`
    );
  };

  if (!sourceSchedule) return null;

  return (
    <dialog
      ref={dialogRef}
      data-side-drawer="right"
      aria-labelledby={drawerTitleId}
      className={styles.drawerDialog}
      onCancel={(event) => {
        if (event.cancelable) {
          event.preventDefault();
          if (!isSaving) {
            closeAnimatedRightDrawer(dialogRef.current);
          }
        }
      }}
      onClose={handleDialogClose}
    >
      <div className={styles.drawerHeader}>
        <div>
          <p className={styles.drawerEyebrow}>COPIAR REPERTÓRIO</p>
          <h2 id={drawerTitleId} className={styles.drawerTitle}>
            Colar set de músicas
          </h2>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          aria-label="Fechar painel"
          className={styles.drawerCloseButton}
          disabled={isSaving}
          onClick={() => closeAnimatedRightDrawer(dialogRef.current)}
        >
          <CloseIcon />
        </button>
      </div>

      <form className={styles.drawerForm} noValidate onSubmit={handleSubmit}>
        <div className={styles.drawerBody}>
          <section className={styles.copySourceCard} aria-label="Set de origem">
            <div className={styles.copySourceHeader}>
              <MusicIcon />
              <div>
                <p className={styles.copySourceTitle}>
                  {sourceSchedule.title || sourceSchedule.name}
                </p>
                <p className={styles.copySourceMeta}>
                  {sourceSchedule.fullDateLabel} às {sourceSchedule.time} ·{" "}
                  {sourceSongs.length}{" "}
                  {sourceSongs.length === 1 ? "música" : "músicas"}
                </p>
              </div>
            </div>

            <ol className={styles.copyPreviewList}>
              {sourceSongs.map((song, idx) => (
                <li key={song.id} className={styles.copyPreviewItem}>
                  <span className={styles.copyPreviewPos}>{idx + 1}.</span>
                  <span className={styles.copyPreviewName}>{song.title}</span>
                  <span className={styles.copyPreviewArtist}>
                    — {song.artist}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <fieldset className={styles.copyTargetsFieldset}>
            <legend className={styles.fieldLabel}>
              Escolha onde colar este set
            </legend>

            {availableTargets.length === 0 ? (
              <p className={styles.copyEmptyNote}>
                Não há outras escalas disponíveis onde você possa gerenciar
                músicas neste momento.
              </p>
            ) : (
              <div className={styles.copyTargetsList}>
                {availableTargets.map((target) => {
                  const isSelected = selectedTargetIds.includes(target.id);
                  const existingCount =
                    target.songsCount ?? target.songs?.length ?? 0;

                  return (
                    <label
                      key={target.id}
                      className={`${styles.copyTargetCard} ${
                        isSelected ? styles.copyTargetCardSelected : ""
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={isSaving}
                        className="visually-hidden"
                        onChange={() => toggleTarget(target.id)}
                      />

                      <span className={styles.copyTargetCheck}>
                        {isSelected && <CheckIcon />}
                      </span>

                      <span className={styles.copyTargetText}>
                        <span className={styles.copyTargetTitle}>
                          {target.title || target.name}
                        </span>
                        <span className={styles.copyTargetMeta}>
                          <CalendarIcon />
                          <span>{target.fullDateLabel}</span>
                          <ClockIcon />
                          <span>{target.time}</span>
                        </span>
                        {existingCount > 0 && (
                          <span className={styles.copyTargetCount}>
                            Já possui {existingCount}{" "}
                            {existingCount === 1 ? "música" : "músicas"}
                          </span>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>

          {selectedHasExistingSongs && (
            <fieldset className={styles.copyModeFieldset}>
              <legend className={styles.fieldLabel}>
                Escala de destino já possui músicas
              </legend>
              <div className={styles.copyModeOptions}>
                <label className={styles.copyModeOption}>
                  <input
                    type="radio"
                    name="copyMode"
                    value="replace"
                    checked={copyMode === "replace"}
                    disabled={isSaving}
                    onChange={() => setCopyMode("replace")}
                  />
                  <span>Substituir músicas atuais</span>
                </label>
                <label className={styles.copyModeOption}>
                  <input
                    type="radio"
                    name="copyMode"
                    value="append"
                    checked={copyMode === "append"}
                    disabled={isSaving}
                    onChange={() => setCopyMode("append")}
                  />
                  <span>Adicionar ao final da lista</span>
                </label>
              </div>
            </fieldset>
          )}

          {formError && (
            <div className={styles.errorBanner} role="alert">
              <AlertCircleIcon className={styles.errorIcon} />
              <span>{formError}</span>
            </div>
          )}
        </div>

        <div className={styles.drawerFooter}>
          <button
            type="button"
            className={styles.drawerCancelButton}
            disabled={isSaving}
            onClick={() => closeAnimatedRightDrawer(dialogRef.current)}
          >
            Cancelar
          </button>

          <button
            type="submit"
            className={styles.drawerSubmitButton}
            disabled={isSaving || selectedTargetIds.length === 0}
            aria-busy={isSaving}
          >
            {isSaving ? "Colando..." : "Colar set"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
