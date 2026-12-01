"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { usePrivateWorkspace } from "@/components/layout/PrivateWorkspaceContext";
import { useToast } from "@/components/ui/ToastProvider";
import {
  AlertCircleIcon,
  CheckIcon,
  CloseIcon,
  PlayIcon,
  RefreshCwIcon,
  SearchIcon,
  SquareIcon,
} from "@/components/ui/icons";
import {
  addSongToSchedule,
  lookupSongLyrics,
  lookupTrackDetails,
  searchDeezerCatalog,
  updateSongInSchedule,
} from "@/features/songs/services/songsService";
import {
  clearRightDrawerAttrs,
  closeAnimatedRightDrawer,
  openRightDrawer,
  setupRightDrawerOutsideCollapse,
  shouldIgnoreRightDrawerClose,
} from "@/lib/rightDrawer";
import {
  SongCoverArt,
  formatSongDuration,
} from "./SongCoverArt";
import styles from "./SongsView.module.css";

export function SongPickerDrawer({
  mode = "create",
  schedule = null,
  song = null,
  onSaved,
  onClose,
}) {
  const { notifySchedulesChanged, notifySongsChanged } = usePrivateWorkspace();
  const toast = useToast();
  const scheduleId = schedule?.id || "";
  const scheduleTitle = schedule?.title || schedule?.name || "ESCALA DO CULTO";

  const isEditing = mode === "edit" && Boolean(song);

  const drawerTitleId = useId();
  const catalogSearchId = useId();
  const titleInputId = useId();
  const artistInputId = useId();
  const keyInputId = useId();
  const bpmInputId = useId();
  const lyricsInputId = useId();

  const dialogRef = useRef(null);
  const catalogInputRef = useRef(null);
  const audioRef = useRef(null);
  const searchSeqRef = useRef(0);
  const lyricsSeqRef = useRef(0);
  const detailsSeqRef = useRef(0);
  const keyEditedRef = useRef(false);
  const bpmEditedRef = useRef(false);
  const isCleaningUpRef = useRef(false);

  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogResults, setCatalogResults] = useState([]);
  const [isSearchingCatalog, setIsSearchingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState("");
  const [playingTrackId, setPlayingTrackId] = useState("");

  const [showFormFields, setShowFormFields] = useState(isEditing);
  const [selectedDeezerId, setSelectedDeezerId] = useState(() =>
    isEditing ? song?.deezerTrackId || "" : ""
  );
  const [title, setTitle] = useState(() => (isEditing ? song?.title || "" : ""));
  const [artist, setArtist] = useState(() =>
    isEditing ? song?.artist || "" : ""
  );
  const [album, setAlbum] = useState(() => (isEditing ? song?.album || "" : ""));
  const [coverUrl, setCoverUrl] = useState(() =>
    isEditing ? song?.coverUrl || "" : ""
  );
  const [deezerLink, setDeezerLink] = useState(() =>
    isEditing ? song?.deezerLink || "" : ""
  );
  const [durationSeconds, setDurationSeconds] = useState(() =>
    isEditing ? song?.durationSeconds || null : null
  );
  const [musicalKey, setMusicalKey] = useState(() =>
    isEditing ? song?.musicalKey || "" : ""
  );
  const [bpm, setBpm] = useState(() =>
    isEditing && song?.bpm != null ? String(song.bpm) : ""
  );
  const [lyrics, setLyrics] = useState(() =>
    isEditing ? song?.lyrics || "" : ""
  );
  const [lyricsSource, setLyricsSource] = useState(() =>
    isEditing ? song?.lyricsSource || "" : ""
  );
  const [isLoadingTrackDetails, setIsLoadingTrackDetails] = useState(false);
  const [isLoadingLyrics, setIsLoadingLyrics] = useState(false);
  const [lyricsStatusNote, setLyricsStatusNote] = useState("");
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const stopPreview = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingTrackId("");
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    isCleaningUpRef.current = false;
    openRightDrawer(dialog);
    const rafId = window.requestAnimationFrame(() => {
      if (!isEditing) {
        catalogInputRef.current?.focus();
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      isCleaningUpRef.current = true;
      stopPreview();
      clearRightDrawerAttrs(dialog);
      dialog.removeAttribute("data-closing");
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [isEditing, stopPreview]);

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
    stopPreview();
    dialog.returnValue = "";
    onClose?.();
  };

  const runCatalogSearch = useCallback(
    async (rawQuery) => {
      const query = String(rawQuery ?? "").trim();
      if (query.length < 2 || !scheduleId) {
        setCatalogResults([]);
        setCatalogError("");
        setIsSearchingCatalog(false);
        return;
      }

      const reqId = ++searchSeqRef.current;
      setIsSearchingCatalog(true);
      setCatalogError("");
      const res = await searchDeezerCatalog({ scheduleId, query });
      if (reqId !== searchSeqRef.current) return;
      setIsSearchingCatalog(false);

      if (res.ok && Array.isArray(res.data)) {
        setCatalogResults(res.data);
        setCatalogError("");
      } else {
        setCatalogError(
          res.error || "Não foi possível consultar o catálogo do Deezer."
        );
      }
    },
    [scheduleId]
  );

  useEffect(() => {
    if (isEditing) return undefined;
    const trimmed = catalogQuery.trim();
    if (trimmed.length < 2) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      runCatalogSearch(trimmed);
    }, 360);

    return () => {
      window.clearTimeout(timer);
    };
  }, [catalogQuery, isEditing, runCatalogSearch]);

  const fetchLyricsForTrack = useCallback(
    async ({ title: trackTitle, artist: trackArtist, album: trackAlbum, duration }) => {
      if (!trackTitle?.trim() || !trackArtist?.trim() || !scheduleId) return;
      const reqId = ++lyricsSeqRef.current;
      setIsLoadingLyrics(true);
      setLyricsStatusNote("Buscando letra no LRCLIB...");

      const res = await lookupSongLyrics({
        scheduleId,
        title: trackTitle,
        artist: trackArtist,
        album: trackAlbum,
        duration,
      });
      if (reqId !== lyricsSeqRef.current) return;
      setIsLoadingLyrics(false);

      if (res.ok && res.data?.lyrics) {
        setLyrics(res.data.lyrics);
        setLyricsSource(res.data.source || "LRCLIB");
        setLyricsStatusNote("");
      } else {
        setLyricsStatusNote(
          "Letra não encontrada automaticamente. Você pode colar ou digitar abaixo."
        );
      }
    },
    [scheduleId]
  );

  const fetchTrackDetailsForTrack = useCallback(
    async (deezerTrackId) => {
      if (!deezerTrackId || !scheduleId) return;
      const reqId = ++detailsSeqRef.current;
      setIsLoadingTrackDetails(true);
      const res = await lookupTrackDetails({ scheduleId, deezerTrackId });
      if (reqId !== detailsSeqRef.current) return;
      setIsLoadingTrackDetails(false);

      if (res.ok && res.data) {
        if (!keyEditedRef.current && res.data.musicalKey) {
          setMusicalKey(res.data.musicalKey);
        }
        if (!bpmEditedRef.current && res.data.bpm != null) {
          setBpm(String(res.data.bpm));
        }
      }
    },
    [scheduleId]
  );

  const handleSelectTrack = (track) => {
    stopPreview();
    setShowFormFields(true);
    setSelectedDeezerId(track.deezerTrackId);
    setTitle(track.title);
    setArtist(track.artist);
    setAlbum(track.album || "");
    setCoverUrl(track.coverUrl || "");
    setDeezerLink(track.deezerLink || "");
    setDurationSeconds(track.durationSeconds || null);
    keyEditedRef.current = false;
    bpmEditedRef.current = false;
    setMusicalKey("");
    setBpm("");
    setLyrics("");
    setLyricsSource("");
    setFormError("");

    fetchTrackDetailsForTrack(track.deezerTrackId);
    fetchLyricsForTrack({
      title: track.title,
      artist: track.artist,
      album: track.album,
      duration: track.durationSeconds,
    });
  };

  const handleTogglePreview = (track) => {
    if (!track.previewUrl) return;
    if (playingTrackId === track.deezerTrackId) {
      stopPreview();
      return;
    }

    stopPreview();
    const audio = new Audio(track.previewUrl);
    audio.volume = 0.7;
    audio.addEventListener("ended", () => {
      setPlayingTrackId((current) =>
        current === track.deezerTrackId ? "" : current
      );
    });
    audio.play().catch(() => {
      toast.error("Não foi possível reproduzir a prévia desta faixa.");
      setPlayingTrackId("");
    });
    audioRef.current = audio;
    setPlayingTrackId(track.deezerTrackId);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving || !scheduleId) return;

    const cleanTitle = title.trim();
    const cleanArtist = artist.trim();
    if (!cleanTitle || !cleanArtist) {
      setShowFormFields(true);
      setFormError("Informe o título da música e o artista.");
      return;
    }

    const cleanBpm = bpm.trim();
    let parsedBpm = null;
    if (cleanBpm) {
      const numericBpm = Number(cleanBpm);
      if (
        !Number.isInteger(numericBpm) ||
        numericBpm < 20 ||
        numericBpm > 300
      ) {
        setShowFormFields(true);
        setFormError("Informe um BPM válido entre 20 e 300.");
        return;
      }
      parsedBpm = numericBpm;
    }

    const cleanLyrics = lyrics.trim();
    const resolvedSource = cleanLyrics
      ? lyricsSource || "MANUAL"
      : null;

    const payload = {
      title: cleanTitle,
      artist: cleanArtist,
      album: album.trim() || null,
      coverUrl: coverUrl.trim() || null,
      deezerTrackId: selectedDeezerId || null,
      deezerLink: deezerLink.trim() || null,
      durationSeconds: durationSeconds || null,
      musicalKey: musicalKey.trim() || null,
      bpm: parsedBpm,
      lyrics: cleanLyrics || null,
      lyricsSource: resolvedSource,
    };

    setFormError("");
    setIsSaving(true);
    const res = isEditing
      ? await updateSongInSchedule(scheduleId, song.id, payload)
      : await addSongToSchedule(scheduleId, payload);
    setIsSaving(false);

    if (!res.ok) {
      setFormError(res.error || "Não foi possível salvar a música.");
      return;
    }

    stopPreview();
    notifySchedulesChanged();
    notifySongsChanged();
    onSaved?.();
    await closeAnimatedRightDrawer(dialogRef.current);
    toast.success(
      isEditing
        ? `"${cleanTitle}" atualizada.`
        : `"${cleanTitle}" adicionada a "${scheduleTitle}".`
    );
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
          if (!isSaving) {
            stopPreview();
            closeAnimatedRightDrawer(dialogRef.current);
          }
        }
      }}
      onClose={handleDialogClose}
    >
      <div className={styles.drawerHeader}>
        <div>
          <p className={styles.drawerEyebrow}>
            {scheduleTitle}
          </p>
          <h2 id={drawerTitleId} className={styles.drawerTitle}>
            {isEditing ? "Editar música" : "Adicionar música"}
          </h2>
        </div>

        <button
          type="button"
          aria-label="Fechar painel"
          className={styles.drawerCloseButton}
          disabled={isSaving}
          onClick={() => {
            stopPreview();
            closeAnimatedRightDrawer(dialogRef.current);
          }}
        >
          <CloseIcon />
        </button>
      </div>

      <form className={styles.drawerForm} noValidate onSubmit={handleSubmit}>
        <div className={styles.drawerBody}>
          {!isEditing && (
            <section className={styles.catalogSection}>
              <div className={styles.fieldLabelRow}>
                <label htmlFor={catalogSearchId} className={styles.fieldLabel}>
                  Pesquisar música
                </label>
                <button
                  type="button"
                  className={styles.inlineActionLink}
                  onClick={() => setShowFormFields((prev) => !prev)}
                >
                  {showFormFields
                    ? "Ocultar formulário manual"
                    : "Cadastrar manualmente"}
                </button>
              </div>

              <div className={styles.searchFieldWrap}>
                <SearchIcon className={styles.searchIcon} />
                <input
                  ref={catalogInputRef}
                  id={catalogSearchId}
                  type="search"
                  value={catalogQuery}
                  placeholder="Digite o nome da música ou artista..."
                  className={styles.searchInput}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      runCatalogSearch(catalogQuery);
                    }
                  }}
                  onChange={(event) => {
                    const nextVal = event.currentTarget.value;
                    setCatalogQuery(nextVal);
                    if (nextVal.trim().length < 2) {
                      setCatalogResults([]);
                      setCatalogError("");
                    }
                  }}
                />
              </div>

              {catalogError && (
                <div className={styles.errorBanner} role="alert">
                  <AlertCircleIcon className={styles.errorIcon} />
                  <span>{catalogError}</span>
                </div>
              )}

              {isSearchingCatalog && (
                <p className={styles.catalogStatus}>Buscando músicas...</p>
              )}

              {!isSearchingCatalog &&
                catalogQuery.trim().length >= 2 &&
                !catalogError &&
                catalogResults.length === 0 && (
                  <p className={styles.catalogStatus}>
                    Nenhuma música encontrada para &ldquo;
                    {catalogQuery.trim()}&rdquo;.
                  </p>
                )}

              {catalogResults.length > 0 && (
                <ul
                  className={styles.catalogResultsList}
                  aria-label="Resultados da busca"
                >
                  {catalogResults.map((track) => {
                    const isSelected =
                      selectedDeezerId === track.deezerTrackId;
                    const isPlaying =
                      playingTrackId === track.deezerTrackId;
                    const durationText = formatSongDuration(
                      track.durationSeconds
                    );

                    return (
                      <li
                        key={track.deezerTrackId}
                        className={`${styles.catalogResultItem} ${
                          isSelected ? styles.catalogResultSelected : ""
                        }`}
                      >
                        <button
                          type="button"
                          className={styles.catalogResultSelectBtn}
                          onClick={() => handleSelectTrack(track)}
                        >
                          <SongCoverArt
                            coverUrl={track.coverUrl}
                            alt={`Capa de ${track.title}`}
                            size="sm"
                          />
                          <span className={styles.catalogResultMeta}>
                            <span className={styles.catalogResultTitle}>
                              {track.title}
                            </span>
                            <span className={styles.catalogResultArtist}>
                              {track.artist}
                              {track.album ? ` · ${track.album}` : ""}
                              {durationText ? ` · ${durationText}` : ""}
                            </span>
                          </span>
                          {isSelected && (
                            <span
                              className={styles.catalogSelectedCheck}
                              aria-hidden="true"
                            >
                              <CheckIcon />
                            </span>
                          )}
                        </button>

                        {track.previewUrl && (
                          <button
                            type="button"
                            aria-label={
                              isPlaying
                                ? `Parar prévia de ${track.title}`
                                : `Ouvir prévia de ${track.title}`
                            }
                            title={isPlaying ? "Parar prévia" : "Ouvir prévia (30s)"}
                            className={`${styles.previewBtn} ${
                              isPlaying ? styles.previewBtnPlaying : ""
                            }`}
                            onClick={() => handleTogglePreview(track)}
                          >
                            {isPlaying ? <SquareIcon /> : <PlayIcon />}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {showFormFields && (
            <section className={styles.songFieldsSection}>
              {(coverUrl || title) && (
                <div className={styles.selectedTrackSummary}>
                  <SongCoverArt
                    coverUrl={coverUrl}
                    alt={title ? `Capa de ${title}` : ""}
                    size="md"
                  />
                  <div className={styles.selectedTrackSummaryText}>
                    <p className={styles.selectedTrackTitle}>
                      {title || "Nova música"}
                    </p>
                    <p className={styles.selectedTrackArtist}>
                      {artist || "Informe o artista abaixo"}
                    </p>
                  </div>
                </div>
              )}

              <div className={styles.twoColGrid}>
                <div className={styles.fieldGroup}>
                  <div className={styles.fieldLabelRow}>
                    <label htmlFor={titleInputId} className={styles.fieldLabel}>
                      Título da música
                    </label>
                    <span className={styles.requiredTag}>Obrigatório</span>
                  </div>
                  <input
                    id={titleInputId}
                    type="text"
                    required
                    maxLength={160}
                    value={title}
                    placeholder="Ex.: Bondade de Deus"
                    className={styles.input}
                    onChange={(event) => {
                      setTitle(event.currentTarget.value);
                      if (formError) setFormError("");
                    }}
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <div className={styles.fieldLabelRow}>
                    <label htmlFor={artistInputId} className={styles.fieldLabel}>
                      Artista / Ministério
                    </label>
                    <span className={styles.requiredTag}>Obrigatório</span>
                  </div>
                  <input
                    id={artistInputId}
                    type="text"
                    required
                    maxLength={160}
                    value={artist}
                    placeholder="Ex.: Isaías Saad"
                    className={styles.input}
                    onChange={(event) => {
                      setArtist(event.currentTarget.value);
                      if (formError) setFormError("");
                    }}
                  />
                </div>
              </div>

              <div className={styles.twoColGrid}>
                <div className={styles.fieldGroup}>
                  <div className={styles.fieldLabelRow}>
                    <label htmlFor={keyInputId} className={styles.fieldLabel}>
                      Tom
                    </label>
                    <span className={styles.optionalTag}>Opcional</span>
                  </div>
                  <input
                    id={keyInputId}
                    type="text"
                    maxLength={20}
                    value={musicalKey}
                    placeholder={
                      isLoadingTrackDetails ? "Buscando..." : "Ex.: G, Bb, D#m"
                    }
                    className={styles.input}
                    onChange={(event) => {
                      keyEditedRef.current = true;
                      setMusicalKey(event.currentTarget.value);
                    }}
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <div className={styles.fieldLabelRow}>
                    <label htmlFor={bpmInputId} className={styles.fieldLabel}>
                      BPM
                    </label>
                    <span className={styles.optionalTag}>Opcional</span>
                  </div>
                  <input
                    id={bpmInputId}
                    type="number"
                    inputMode="numeric"
                    min={20}
                    max={300}
                    step={1}
                    value={bpm}
                    placeholder={isLoadingTrackDetails ? "Buscando..." : "Ex.: 72"}
                    className={styles.input}
                    onChange={(event) => {
                      bpmEditedRef.current = true;
                      setBpm(event.currentTarget.value);
                      if (formError) setFormError("");
                    }}
                  />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <div className={styles.fieldLabelRow}>
                  <label htmlFor={lyricsInputId} className={styles.fieldLabel}>
                    Letra da música
                  </label>
                  <button
                    type="button"
                    disabled={
                      isLoadingLyrics || !title.trim() || !artist.trim()
                    }
                    className={styles.inlineActionBtn}
                    onClick={() =>
                      fetchLyricsForTrack({
                        title,
                        artist,
                        album,
                        duration: durationSeconds,
                      })
                    }
                  >
                    <RefreshCwIcon />
                    <span>
                      {isLoadingLyrics ? "Buscando..." : "Buscar letra"}
                    </span>
                  </button>
                </div>

                {lyricsStatusNote && (
                  <p className={styles.lyricsHint}>{lyricsStatusNote}</p>
                )}

                <textarea
                  id={lyricsInputId}
                  rows={8}
                  value={lyrics}
                  placeholder="Cole ou ajuste a letra da música aqui para que todos os ministérios possam consultar e copiar."
                  className={styles.lyricsTextarea}
                  onChange={(event) => {
                    setLyrics(event.currentTarget.value);
                    if (!lyricsSource) setLyricsSource("MANUAL");
                  }}
                />
              </div>
            </section>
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
            onClick={() => {
              stopPreview();
              closeAnimatedRightDrawer(dialogRef.current);
            }}
          >
            Cancelar
          </button>

          {showFormFields && (
            <button
              type="submit"
              className={styles.drawerSubmitButton}
              disabled={isSaving || isLoadingLyrics}
              aria-busy={isSaving}
            >
              {isSaving
                ? "Salvando..."
                : isEditing
                  ? "Salvar música"
                  : "Adicionar ao culto"}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
