"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePrivateWorkspace } from "@/components/layout/PrivateShell";
import { useToast } from "@/components/ui/ToastProvider";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CalendarXIcon,
  CheckIcon,
  CloseIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  TrashIcon,
} from "@/components/ui/icons";
import {
  buildUnavailabilityRangeIso,
  createUnavailability,
  DAY_SLOTS,
  deleteUnavailability,
  EMPTY_WEEKLY_AVAILABILITY,
  formatUnavailabilityForUi,
  getMyWeeklyAvailability,
  getMyWorshipService,
  saveMyWorshipService,
  listMyUnavailabilities,
  mapApiWeekToUi,
  mapUiWeekToApiDays,
  replaceMyWeeklyAvailability,
  sortUnavailabilities,
  updateUnavailability,
  WEEK_DAYS,
} from "@/features/availability/services/availabilityService";
import {
  compareIsoDates,
  countInclusiveDays,
  formatCalendarDatePtBr,
  formatDateTimePtBrInZone,
  formatDurationDaysPtBr,
  formatIntervalDurationPtBr,
  formatTotalUnavailableDurationPtBr,
} from "@/features/availability/utils/calendarDates";
import {
  getTodayIsoInZone,
  normalizeWallTime,
} from "@/features/schedules/utils/scheduleDates";
import { isAdmin } from "@/lib/roles";
import { WORSHIP_SERVICE_OPTIONS } from "@/lib/worshipServices";
import { AvailabilitySkeleton } from "./AvailabilitySkeleton";
import styles from "./AvailabilityView.module.css";

function updateDaySlots(currentSlots, slotId, checked) {
  if (slotId === "unavailable") {
    return checked ? ["unavailable"] : [];
  }

  if (slotId === "allDay") {
    return checked ? ["allDay"] : [];
  }

  const withoutExclusive = currentSlots.filter(
    (id) => id !== "unavailable" && id !== "allDay"
  );

  if (checked) {
    const next = withoutExclusive.includes(slotId)
      ? withoutExclusive
      : [...withoutExclusive, slotId];
    if (
      next.includes("morning") &&
      next.includes("afternoon") &&
      next.includes("evening")
    ) {
      return ["allDay"];
    }
    return next;
  }

  return withoutExclusive.filter((id) => id !== slotId);
}

function formatExceptionDisplay(item) {
  if (!item) return "";
  if (item.isFullDay) {
    return item.mode === "single"
      ? formatCalendarDatePtBr(item.startDate)
      : `${formatCalendarDatePtBr(item.startDate)} → ${formatCalendarDatePtBr(item.endDate)}`;
  }

  if (item.startDate === item.endDate) {
    return `${formatCalendarDatePtBr(item.startDate)} (${item.startTime} – ${item.endTime})`;
  }

  return `${formatCalendarDatePtBr(item.startDate)} ${item.startTime} → ${formatCalendarDatePtBr(item.endDate)} ${item.endTime}`;
}

async function fetchAvailabilityData() {
  const [weekRes, unavailRes, worshipRes] = await Promise.all([
    getMyWeeklyAvailability(),
    listMyUnavailabilities(),
    getMyWorshipService(),
  ]);

  if (!weekRes.ok || !unavailRes.ok || !worshipRes.ok) {
    return {
      ok: false,
      error:
        weekRes.error ||
        unavailRes.error ||
        worshipRes.error ||
        "Não foi possível carregar sua disponibilidade.",
    };
  }

  const mappedWeek = mapApiWeekToUi(weekRes.data);
  const mappedExceptions = sortUnavailabilities(
    (Array.isArray(unavailRes.data) ? unavailRes.data : [])
      .map(formatUnavailabilityForUi)
      .filter(Boolean)
  );

  return {
    ok: true,
    mappedWeek,
    mappedExceptions,
    worshipService: worshipRes.data?.worshipService ?? "",
  };
}

export function AvailabilityView() {
  const {
    currentUser,
    syncVersion,
    notifySchedulesChanged,
    setUnsavedChangesNotice,
  } = usePrivateWorkspace();
  const toast = useToast();
  const isAvailabilityRestricted = isAdmin(currentUser);

  const weeklyHeadingId = useId();
  const worshipHeadingId = useId();
  const exceptionsHeadingId = useId();
  const singleDateId = useId();
  const rangeStartId = useId();
  const rangeEndId = useId();
  const startTimeId = useId();
  const endTimeId = useId();
  const timeHintId = useId();
  const reasonInputId = useId();
  const reasonHintId = useId();
  const formErrorId = useId();

  const singleDateRef = useRef(null);
  const rangeStartRef = useRef(null);
  const rangeEndRef = useRef(null);
  const startTimeRef = useRef(null);
  const endTimeRef = useRef(null);
  const announceTimerRef = useRef(null);
  const hasLoadedRef = useRef(false);
  const fetchSeqRef = useRef(0);
  const hasUnsavedWeeklyRef = useRef(false);
  const hasUnsavedWorshipRef = useRef(false);
  const isSavingWeeklyRef = useRef(false);
  const isEditingExceptionRef = useRef(false);
  const isSubmittingExceptionRef = useRef(false);
  const deletingExceptionIdRef = useRef("");

  const [todayIso] = useState(() => getTodayIsoInZone());
  const [isLoading, setIsLoading] = useState(() => !isAvailabilityRestricted);
  const [loadError, setLoadError] = useState("");
  const [weeklyAvailability, setWeeklyAvailability] = useState(
    () => ({ ...EMPTY_WEEKLY_AVAILABILITY })
  );
  const [savedWeeklySnapshot, setSavedWeeklySnapshot] = useState(null);
  const [worshipService, setWorshipService] = useState("");
  const [savedWorshipService, setSavedWorshipService] = useState("");
  const [isSavingWeekly, setIsSavingWeekly] = useState(false);

  const [exceptionMode, setExceptionMode] = useState("single");
  const [singleDate, setSingleDate] = useState("");
  const [rangeStart, setRangeStart] = useState("");
  const [rangeEnd, setRangeEnd] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [reason, setReason] = useState("");
  const [editingException, setEditingException] = useState(null);
  const [exceptions, setExceptions] = useState([]);
  const [formError, setFormError] = useState("");
  const [errorField, setErrorField] = useState("");
  const [isSubmittingException, setIsSubmittingException] = useState(false);
  const [deletingExceptionId, setDeletingExceptionId] = useState("");
  const [conflictNotice, setConflictNotice] = useState(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  useEffect(() => {
    return () => {
      if (announceTimerRef.current !== null) {
        window.clearTimeout(announceTimerRef.current);
      }
    };
  }, []);

  const applyLoadedData = useCallback((result) => {
    hasLoadedRef.current = true;
    setLoadError("");
    setWeeklyAvailability(result.mappedWeek);
    setSavedWeeklySnapshot(
      JSON.stringify(mapUiWeekToApiDays(result.mappedWeek))
    );
    setExceptions(result.mappedExceptions);
    setWorshipService(result.worshipService);
    setSavedWorshipService(result.worshipService);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (isAvailabilityRestricted) return undefined;
    let active = true;
    const seq = ++fetchSeqRef.current;

    fetchAvailabilityData().then((result) => {
      if (!active || seq !== fetchSeqRef.current) return;

      if (!result.ok) {
        setLoadError(result.error);
        setIsLoading(false);
        return;
      }

      applyLoadedData(result);
    });

    return () => {
      active = false;
    };
  }, [isAvailabilityRestricted, applyLoadedData]);

  useEffect(() => {
    if (
      isAvailabilityRestricted ||
      syncVersion === 0 ||
      !hasLoadedRef.current
    ) {
      return undefined;
    }

    let active = true;
    const seq = ++fetchSeqRef.current;

    fetchAvailabilityData().then((result) => {
      if (!active || seq !== fetchSeqRef.current || !result.ok) return;

      if (!hasUnsavedWeeklyRef.current && !isSavingWeeklyRef.current) {
        setWeeklyAvailability(result.mappedWeek);
        setSavedWeeklySnapshot(
          JSON.stringify(mapUiWeekToApiDays(result.mappedWeek))
        );
      }
      if (!hasUnsavedWorshipRef.current && !isSavingWeeklyRef.current) {
        setWorshipService(result.worshipService);
        setSavedWorshipService(result.worshipService);
      }
      if (
        !isEditingExceptionRef.current &&
        !isSubmittingExceptionRef.current &&
        !deletingExceptionIdRef.current
      ) {
        setExceptions(result.mappedExceptions);
      }
    });

    return () => {
      active = false;
    };
  }, [isAvailabilityRestricted, syncVersion]);

  const announce = (message) => {
    if (announceTimerRef.current !== null) {
      window.clearTimeout(announceTimerRef.current);
    }
    setLiveAnnouncement("");
    if (!message) return;

    announceTimerRef.current = window.setTimeout(() => {
      setLiveAnnouncement(message);
    }, 200);
  };

  const handleRetryLoad = async () => {
    if (isAvailabilityRestricted) return;
    const seq = ++fetchSeqRef.current;
    setIsLoading(true);
    setLoadError("");

    const result = await fetchAvailabilityData();
    if (seq !== fetchSeqRef.current) return;
    if (!result.ok) {
      setLoadError(result.error);
      setIsLoading(false);
      return;
    }

    applyLoadedData(result);
  };

  const hasUnsavedWeeklyChanges = useMemo(() => {
    if (savedWeeklySnapshot === null) return false;
    return (
      JSON.stringify(mapUiWeekToApiDays(weeklyAvailability)) !==
      savedWeeklySnapshot
    );
  }, [weeklyAvailability, savedWeeklySnapshot]);

  const hasUnsavedWorshipChanges = worshipService !== savedWorshipService;
  const hasUnsavedChanges = hasUnsavedWeeklyChanges || hasUnsavedWorshipChanges;

  useEffect(() => {
    setUnsavedChangesNotice(
      !isAvailabilityRestricted && !isLoading && !loadError && hasUnsavedChanges
        ? {
            title: "Alterações não salvas.",
            description: 'Clique em "Salvar alterações" para aplicar.',
          }
        : null
    );
    return () => setUnsavedChangesNotice(null);
  }, [
    hasUnsavedChanges,
    isAvailabilityRestricted,
    isLoading,
    loadError,
    setUnsavedChangesNotice,
  ]);

  useEffect(() => {
    hasUnsavedWeeklyRef.current = hasUnsavedWeeklyChanges;
  }, [hasUnsavedWeeklyChanges]);

  useEffect(() => {
    hasUnsavedWorshipRef.current = hasUnsavedWorshipChanges;
  }, [hasUnsavedWorshipChanges]);

  useEffect(() => {
    isSavingWeeklyRef.current = isSavingWeekly;
  }, [isSavingWeekly]);

  useEffect(() => {
    isEditingExceptionRef.current = Boolean(editingException);
  }, [editingException]);

  useEffect(() => {
    isSubmittingExceptionRef.current = isSubmittingException;
  }, [isSubmittingException]);

  useEffect(() => {
    deletingExceptionIdRef.current = deletingExceptionId;
  }, [deletingExceptionId]);

  const previewDurationLabel = useMemo(() => {
    const startIso = exceptionMode === "single" ? singleDate : rangeStart;
    const endIso = exceptionMode === "single" ? singleDate : rangeEnd;
    if (!startIso || !endIso || compareIsoDates(endIso, startIso) < 0) {
      return "";
    }

    const cleanStart = normalizeWallTime(startTime);
    const cleanEnd = normalizeWallTime(endTime);
    const hasAnyTime = Boolean(startTime.trim() || endTime.trim());

    if (hasAnyTime) {
      if (!cleanStart || !cleanEnd) return "";
      const { startAt, endAt } = buildUnavailabilityRangeIso(
        startIso,
        endIso,
        cleanStart,
        cleanEnd
      );
      if (!startAt || !endAt || Date.parse(endAt) <= Date.parse(startAt)) {
        return "";
      }
      return formatIntervalDurationPtBr({ startAt, endAt, isFullDay: false });
    }

    if (exceptionMode === "single") return "";
    return formatDurationDaysPtBr(countInclusiveDays(startIso, endIso));
  }, [exceptionMode, singleDate, rangeStart, rangeEnd, startTime, endTime]);

  const totalUnavailableLabel = useMemo(
    () => formatTotalUnavailableDurationPtBr(exceptions),
    [exceptions]
  );

  const handleToggleSlot = (dayId, slotId, checked) => {
    setWeeklyAvailability((prev) => ({
      ...prev,
      [dayId]: updateDaySlots(prev[dayId] ?? [], slotId, checked),
    }));
  };

  const clearFormError = () => {
    if (formError) setFormError("");
    if (errorField) setErrorField("");
  };

  const resetExceptionForm = () => {
    setEditingException(null);
    setExceptionMode("single");
    setSingleDate("");
    setRangeStart("");
    setRangeEnd("");
    setStartTime("");
    setEndTime("");
    setReason("");
    setFormError("");
    setErrorField("");
  };

  const handleModeChange = (nextMode) => {
    setExceptionMode(nextMode);
    setFormError("");
    setErrorField("");
    announce("");
  };

  const handleStartEditException = (item) => {
    if (!item || isSubmittingException) return;
    setEditingException(item);
    setExceptionMode(item.mode);
    if (item.mode === "single") {
      setSingleDate(item.startDate);
      setRangeStart("");
      setRangeEnd("");
    } else {
      setRangeStart(item.startDate);
      setRangeEnd(item.endDate);
      setSingleDate("");
    }
    setStartTime(item.isFullDay ? "" : item.startTime || "");
    setEndTime(item.isFullDay ? "" : item.endTime || "");
    setReason(item.reason || "");
    setFormError("");
    setErrorField("");

    window.requestAnimationFrame(() => {
      if (item.mode === "single") {
        singleDateRef.current?.focus();
      } else {
        rangeStartRef.current?.focus();
      }
    });
  };

  const applySavedConflictNotice = (savedData) => {
    const conflicts = Array.isArray(savedData?.conflictingAssignments)
      ? savedData.conflictingAssignments
      : [];

    if (conflicts.length > 0) {
      setConflictNotice({
        unavailabilityId: savedData.id,
        conflicts,
      });
      toast.error(
        `Atenção: você já está escalado em ${conflicts.length} ${
          conflicts.length === 1 ? "evento" : "eventos"
        } neste período. Peça troca na página de Escala.`
      );
    } else if (conflictNotice?.unavailabilityId === savedData?.id) {
      setConflictNotice(null);
    }
  };

  const handleAddOrUpdateException = async (event) => {
    event.preventDefault();
    if (isSubmittingException || isLoading || Boolean(loadError)) return;

    const failValidation = (msg, field, ref) => {
      setFormError(msg);
      setErrorField(field);
      announce(msg);
      toast.error(msg);
      ref?.current?.focus();
    };

    let startIso = "";
    let endIso = "";

    if (exceptionMode === "single") {
      if (!singleDate) {
        failValidation(
          "Selecione uma data específica para adicionar.",
          "singleDate",
          singleDateRef
        );
        return;
      }
      startIso = singleDate;
      endIso = singleDate;
    } else {
      if (!rangeStart) {
        failValidation(
          "Informe a data de início do período indisponível.",
          "rangeStart",
          rangeStartRef
        );
        return;
      }
      if (!rangeEnd) {
        failValidation(
          "Informe a data de término do período indisponível.",
          "rangeEnd",
          rangeEndRef
        );
        return;
      }
      if (compareIsoDates(rangeEnd, rangeStart) < 0) {
        failValidation(
          "A data de término deve ser igual ou posterior à data de início.",
          "rangeEnd",
          rangeEndRef
        );
        return;
      }
      startIso = rangeStart;
      endIso = rangeEnd;
    }

    const hasStartTime = Boolean(startTime.trim());
    const hasEndTime = Boolean(endTime.trim());
    if (hasStartTime && !hasEndTime) {
      failValidation(
        "Informe também o horário de término, ou deixe os dois horários em branco para o dia inteiro.",
        "endTime",
        endTimeRef
      );
      return;
    }
    if (!hasStartTime && hasEndTime) {
      failValidation(
        "Informe também o horário de início, ou deixe os dois horários em branco para o dia inteiro.",
        "startTime",
        startTimeRef
      );
      return;
    }

    const cleanStartTime = hasStartTime ? normalizeWallTime(startTime) : "";
    const cleanEndTime = hasEndTime ? normalizeWallTime(endTime) : "";
    if (hasStartTime && !cleanStartTime) {
      failValidation(
        "Informe um horário de início válido.",
        "startTime",
        startTimeRef
      );
      return;
    }
    if (hasEndTime && !cleanEndTime) {
      failValidation(
        "Informe um horário de término válido.",
        "endTime",
        endTimeRef
      );
      return;
    }

    const rangeIso = buildUnavailabilityRangeIso(
      startIso,
      endIso,
      cleanStartTime,
      cleanEndTime
    );
    const nextStartMs = Date.parse(rangeIso.startAt);
    const nextEndMs = Date.parse(rangeIso.endAt);

    if (
      Number.isNaN(nextStartMs) ||
      Number.isNaN(nextEndMs) ||
      nextEndMs <= nextStartMs
    ) {
      failValidation(
        "O horário de término deve ser posterior ao horário de início.",
        "endTime",
        endTimeRef
      );
      return;
    }

    if (compareIsoDates(endIso, todayIso) < 0) {
      failValidation(
        exceptionMode === "single"
          ? "Não é possível registrar uma data que já passou."
          : "A data de término não pode estar no passado.",
        exceptionMode === "single" ? "singleDate" : "rangeEnd",
        exceptionMode === "single" ? singleDateRef : rangeEndRef
      );
      return;
    }

    if (nextEndMs <= Date.now()) {
      failValidation(
        "O horário de término precisa estar no futuro.",
        "endTime",
        endTimeRef
      );
      return;
    }

    const isDuplicate = exceptions.some(
      (item) =>
        item.id !== editingException?.id &&
        Date.parse(item.startAt) === nextStartMs &&
        Date.parse(item.endAt) === nextEndMs
    );
    if (isDuplicate) {
      failValidation(
        "Esta data ou período com esse horário já está registrado.",
        exceptionMode === "single" ? "singleDate" : "rangeStart",
        exceptionMode === "single" ? singleDateRef : rangeStartRef
      );
      return;
    }

    const trimmedReason = reason.trim();

    if (editingException) {
      const rangeChanged =
        Date.parse(editingException.startAt) !== nextStartMs ||
        Date.parse(editingException.endAt) !== nextEndMs;
      const prevReason = (editingException.reason || "").trim();
      const reasonChanged = trimmedReason !== prevReason;

      const patch = {};
      if (rangeChanged) {
        patch.startAt = rangeIso.startAt;
        patch.endAt = rangeIso.endAt;
      }
      if (reasonChanged) {
        patch.reason = trimmedReason || null;
      }

      if (Object.keys(patch).length === 0) {
        resetExceptionForm();
        return;
      }

      setFormError("");
      setErrorField("");
      setIsSubmittingException(true);
      const result = await updateUnavailability(editingException.id, patch);
      setIsSubmittingException(false);

      if (!result.ok || !result.data) {
        const msg =
          result.error || "Não foi possível atualizar a indisponibilidade.";
        setFormError(msg);
        announce(msg);
        toast.error(msg);
        return;
      }

      const formatted = formatUnavailabilityForUi(result.data);
      if (formatted) {
        setExceptions((prev) =>
          sortUnavailabilities(
            prev.map((entry) =>
              entry.id === formatted.id ? formatted : entry
            )
          )
        );
      }

      resetExceptionForm();
      applySavedConflictNotice(result.data);
      notifySchedulesChanged();
      const okMsg = "Indisponibilidade atualizada com sucesso.";
      announce(okMsg);
      toast.success(okMsg);
      return;
    }

    setFormError("");
    setErrorField("");
    setIsSubmittingException(true);
    const result = await createUnavailability({
      startAt: rangeIso.startAt,
      endAt: rangeIso.endAt,
      reason: trimmedReason,
    });
    setIsSubmittingException(false);

    if (!result.ok || !result.data) {
      const msg =
        result.error || "Não foi possível registrar a indisponibilidade.";
      setFormError(msg);
      announce(msg);
      toast.error(msg);
      return;
    }

    const formatted = formatUnavailabilityForUi(result.data);
    if (formatted) {
      setExceptions((prev) =>
        sortUnavailabilities([
          ...prev.filter((entry) => entry.id !== formatted.id),
          formatted,
        ])
      );
    }

    setSingleDate("");
    setRangeStart("");
    setRangeEnd("");
    setStartTime("");
    setEndTime("");
    setReason("");
    setErrorField("");
    applySavedConflictNotice(result.data);
    notifySchedulesChanged();

    const displayLabel = formatted
      ? formatExceptionDisplay(formatted)
      : formatCalendarDatePtBr(startIso);
    const durationSummary = formatted
      ? formatIntervalDurationPtBr(formatted)
      : formatDurationDaysPtBr(countInclusiveDays(startIso, endIso));

    const successMsg =
      (formatted?.mode ?? exceptionMode) === "single"
        ? `Indisponibilidade registrada: ${displayLabel} (${durationSummary}).`
        : `Período indisponível registrado: ${displayLabel} (${durationSummary}).`;
    announce(successMsg);
    toast.success(successMsg);
  };

  const handleRemoveException = async (item) => {
    if (!item?.id || deletingExceptionId) return;

    setDeletingExceptionId(item.id);
    const result = await deleteUnavailability(item.id);
    setDeletingExceptionId("");

    if (!result.ok) {
      const msg =
        result.error || "Não foi possível remover esta indisponibilidade.";
      announce(msg);
      toast.error(msg);
      return;
    }

    setExceptions((prev) => prev.filter((entry) => entry.id !== item.id));
    if (editingException?.id === item.id) {
      resetExceptionForm();
    }
    if (conflictNotice?.unavailabilityId === item.id) {
      setConflictNotice(null);
    }
    notifySchedulesChanged();

    const label = formatExceptionDisplay(item);
    const okMsg = `Exceção removida: ${label}.`;
    announce(okMsg);
    toast.success(okMsg);
  };

  const handleSaveChanges = async () => {
    if (isSavingWeekly || isLoading || Boolean(loadError) || !hasUnsavedChanges) {
      return;
    }

    setIsSavingWeekly(true);
    const payloadDays = mapUiWeekToApiDays(weeklyAvailability);
    const [result, worshipResult] = await Promise.all([
      replaceMyWeeklyAvailability(payloadDays),
      worshipService !== savedWorshipService
        ? saveMyWorshipService(worshipService)
        : Promise.resolve({ ok: true, data: { worshipService } }),
    ]);
    setIsSavingWeekly(false);

    if (!worshipResult.ok) {
      const msg =
        worshipResult.error || "Não foi possível salvar seu horário de culto.";
      announce(msg);
      toast.error(msg);
    } else {
      setSavedWorshipService(worshipResult.data?.worshipService ?? "");
    }

    if (!result.ok) {
      const msg =
        result.error || "Não foi possível salvar sua disponibilidade semanal.";
      announce(msg);
      toast.error(msg);
      return;
    }
    if (!worshipResult.ok) return;

    const mappedWeek = mapApiWeekToUi(result.data);
    setWeeklyAvailability(mappedWeek);
    setSavedWeeklySnapshot(JSON.stringify(mapUiWeekToApiDays(mappedWeek)));
    notifySchedulesChanged();
    const okMsg = "Disponibilidade salva com sucesso.";
    announce(okMsg);
    toast.success(okMsg);
  };

  const hasError = Boolean(formError);
  const singleDateHasError = hasError && errorField === "singleDate";
  const rangeStartHasError = hasError && errorField === "rangeStart";
  const rangeEndHasError = hasError && errorField === "rangeEnd";
  const startTimeHasError = hasError && errorField === "startTime";
  const endTimeHasError = hasError && errorField === "endTime";
  const isEditing = Boolean(editingException);

  if (isAvailabilityRestricted) {
    return (
      <div className={styles.page}>
        <header className={styles.pageHeader}>
          <div className={styles.headerLead}>
            <p className={styles.pageEyebrow}>PLANEJAMENTO PESSOAL</p>
            <h1 className={styles.pageTitle}>Disponibilidade</h1>
          </div>
        </header>

        <div className={styles.restrictedCard}>
          <p className={styles.restrictedTitle}>
            A página de disponibilidade é destinada a membros voluntários,
            responsáveis das escalas, gerentes de ministério e líderes gerais.
            Contas de Administrador e Desenvolvedor são exclusivas para gestão e
            não entram na escala.
          </p>
          <div className={styles.restrictedActions}>
            <Link href="/ministries" className={styles.restrictedPrimaryLink}>
              Ir para Ministérios
            </Link>
            <Link href="/schedule" className={styles.restrictedSecondaryLink}>
              Voltar à escala
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div className={styles.headerLead}>
          <p className={styles.pageEyebrow}>PLANEJAMENTO PESSOAL</p>
          <h1 className={styles.pageTitle}>Minha disponibilidade</h1>
          <p className={styles.pageSubtitle}>
            Informe quando você costuma estar disponível para servir.
          </p>
        </div>

        <button
          type="button"
          className={styles.saveButton}
          disabled={
            isLoading || Boolean(loadError) || isSavingWeekly || !hasUnsavedChanges
          }
          aria-busy={isSavingWeekly}
          onClick={handleSaveChanges}
        >
          <CheckIcon />
          <span>{isSavingWeekly ? "Salvando..." : "Salvar alterações"}</span>
        </button>
      </header>

      <div className="visually-hidden" aria-live="polite" role="status">
        {liveAnnouncement}
      </div>

      {isLoading ? (
        <AvailabilitySkeleton />
      ) : loadError ? (
        <div className={styles.errorCard} role="alert">
          <AlertCircleIcon className={styles.errorIcon} />
          <div className={styles.errorCopy}>
            <p className={styles.errorTitle}>
              Não foi possível carregar sua disponibilidade
            </p>
            <p className={styles.errorDesc}>{loadError}</p>
          </div>
          <button
            type="button"
            className={styles.retryButton}
            onClick={handleRetryLoad}
          >
            <RefreshCwIcon />
            <span>Tentar novamente</span>
          </button>
        </div>
      ) : (
        <>
          <section className={styles.card} aria-labelledby={weeklyHeadingId}>
            <div className={styles.sectionHeaderRow}>
              <div className={styles.sectionHeader}>
                <h2 id={weeklyHeadingId} className={styles.sectionTitle}>
                  Rotina semanal
                </h2>
                <p className={styles.sectionSubtitle}>
                  Selecione um ou mais períodos para cada dia.
                </p>
              </div>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-labelledby={weeklyHeadingId}
              className={styles.tableWrapper}
            >
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Dia</th>
                    {DAY_SLOTS.map((slot) => (
                      <th key={slot.id} scope="col">
                        {slot.label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {WEEK_DAYS.map((day) => {
                    const selectedSlots = weeklyAvailability[day.id] ?? [];

                    return (
                      <tr key={day.id}>
                        <th scope="row" className={styles.dayHeaderCell}>
                          {day.label}
                        </th>

                        {DAY_SLOTS.map((slot) => {
                          const isChecked = selectedSlots.includes(slot.id);
                          const isUnavailable = slot.tone === "unavailable";
                          const inputId = `${day.id}-${slot.id}`;

                          return (
                            <td key={slot.id} className={styles.slotCell}>
                              <label
                                htmlFor={inputId}
                                className={`${styles.slotControl} ${
                                  isChecked
                                    ? isUnavailable
                                      ? styles.slotControlUnavailable
                                      : styles.slotControlAvailable
                                    : ""
                                }`}
                              >
                                <input
                                  id={inputId}
                                  name={`availability-${day.id}`}
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={isSavingWeekly}
                                  className={`visually-hidden ${styles.slotInput}`}
                                  onChange={(event) =>
                                    handleToggleSlot(
                                      day.id,
                                      slot.id,
                                      event.currentTarget.checked
                                    )
                                  }
                                />
                                <span
                                  aria-hidden="true"
                                  className={`${styles.checkboxBox} ${
                                    isChecked
                                      ? isUnavailable
                                        ? styles.checkboxBoxUnavailable
                                        : styles.checkboxBoxAvailable
                                      : ""
                                  }`}
                                >
                                  {isChecked && (
                                    <CheckIcon className={styles.checkGlyph} />
                                  )}
                                </span>
                                <span
                                  aria-hidden="true"
                                  className={styles.slotMobileLabel}
                                >
                                  {slot.label}
                                </span>
                                <span className="visually-hidden">
                                  {day.label}: {slot.label}
                                </span>
                              </label>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className={styles.card} aria-labelledby={worshipHeadingId}>
            <div className={styles.sectionHeaderRow}>
              <div className={styles.sectionHeader}>
                <h2 id={worshipHeadingId} className={styles.sectionTitle}>
                  Seu culto de domingo
                </h2>
                <p className={styles.sectionSubtitle}>
                  Em qual culto você costuma estar? Evitamos escalar você nesse
                  horário para que não perca o seu culto.
                </p>
              </div>
            </div>

            <div
              role="radiogroup"
              aria-labelledby={worshipHeadingId}
              className={styles.worshipOptions}
            >
              {WORSHIP_SERVICE_OPTIONS.map((option) => {
                const isSelected = worshipService === option.value;
                return (
                  <label
                    key={option.value}
                    className={`${styles.worshipOption} ${
                      isSelected ? styles.worshipOptionSelected : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="worshipService"
                      value={option.value}
                      checked={isSelected}
                      disabled={isSavingWeekly}
                      className="visually-hidden"
                      onChange={() => setWorshipService(option.value)}
                    />
                    <span className={styles.worshipOptionDay}>Domingo</span>
                    <span className={styles.worshipOptionTime}>
                      {option.label}
                    </span>
                    {isSelected && (
                      <CheckIcon className={styles.worshipOptionCheck} />
                    )}
                  </label>
                );
              })}
            </div>
          </section>

          <section
            className={styles.card}
            aria-labelledby={exceptionsHeadingId}
          >
            <div className={styles.exceptionsTopRow}>
              <div>
                <p className={styles.exceptionsEyebrow}>EXCEÇÕES</p>
                <h2 id={exceptionsHeadingId} className={styles.sectionTitle}>
                  Datas ou períodos indisponíveis
                </h2>
                <p className={styles.sectionSubtitle}>
                  Viagens, compromissos ou situações pontuais já salvos
                  automaticamente ao registrar.
                </p>
              </div>

              {exceptions.length > 0 && (
                <span className={styles.totalDurationBadge}>
                  Tempo total indisponível:{" "}
                  <strong>{totalUnavailableLabel}</strong>
                </span>
              )}
            </div>

            {conflictNotice?.conflicts?.length > 0 && (
              <div className={styles.conflictBanner} role="alert">
                <div className={styles.conflictHeader}>
                  <div className={styles.conflictLead}>
                    <AlertTriangleIcon className={styles.conflictIcon} />
                    <div>
                      <p className={styles.conflictTitle}>
                        Você já está escalado durante esta ausência
                      </p>
                      <p className={styles.conflictDesc}>
                        Registrar indisponibilidade não remove sua participação
                        automaticamente. Solicite uma troca para os eventos
                        abaixo:
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Dispensar aviso de conflito na escala"
                    className={styles.conflictDismissButton}
                    onClick={() => setConflictNotice(null)}
                  >
                    <CloseIcon />
                  </button>
                </div>

                <ul className={styles.conflictList}>
                  {conflictNotice.conflicts.map((conflict) => {
                    const schedule = conflict.schedule || {};
                    const deptName = schedule.department?.name;
                    return (
                      <li key={conflict.id} className={styles.conflictItem}>
                        <strong>{schedule.name || "Escala"}</strong>
                        {deptName ? ` • ${deptName}` : ""}
                        {schedule.scheduleAt
                          ? ` — ${formatDateTimePtBrInZone(schedule.scheduleAt)}`
                          : ""}
                      </li>
                    );
                  })}
                </ul>

                <div className={styles.conflictFooter}>
                  <Link href="/schedule" className={styles.conflictLink}>
                    Ver escalas e pedir troca
                  </Link>
                </div>
              </div>
            )}

            <form
              className={styles.exceptionForm}
              aria-labelledby={exceptionsHeadingId}
              noValidate
              onSubmit={handleAddOrUpdateException}
            >
              {isEditing && (
                <div className={styles.editingBanner}>
                  <span className={styles.editingText}>
                    Editando exceção de{" "}
                    <strong>{formatExceptionDisplay(editingException)}</strong>
                  </span>
                  <button
                    type="button"
                    className={styles.cancelEditButton}
                    disabled={isSubmittingException}
                    onClick={resetExceptionForm}
                  >
                    Cancelar edição
                  </button>
                </div>
              )}

              <fieldset className={styles.modeFieldset}>
                <legend className="visually-hidden">
                  Tipo de indisponibilidade
                </legend>

                <label
                  className={`${styles.modeOption} ${
                    exceptionMode === "single" ? styles.modeOptionActive : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="exceptionMode"
                    value="single"
                    checked={exceptionMode === "single"}
                    disabled={isSubmittingException}
                    className={`visually-hidden ${styles.modeRadio}`}
                    onChange={() => handleModeChange("single")}
                  />
                  <span>Data específica</span>
                </label>

                <label
                  className={`${styles.modeOption} ${
                    exceptionMode === "range" ? styles.modeOptionActive : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="exceptionMode"
                    value="range"
                    checked={exceptionMode === "range"}
                    disabled={isSubmittingException}
                    className={`visually-hidden ${styles.modeRadio}`}
                    onChange={() => handleModeChange("range")}
                  />
                  <span>Período</span>
                </label>
              </fieldset>

              {exceptionMode === "single" ? (
                <div className={styles.inputsRow}>
                  <div className={styles.dateField}>
                    <div className={styles.fieldLabelRow}>
                      <label
                        htmlFor={singleDateId}
                        className={styles.dateLabel}
                      >
                        Data
                      </label>
                      <span className={styles.requiredTag}>Obrigatório</span>
                    </div>
                    <input
                      ref={singleDateRef}
                      id={singleDateId}
                      name="singleDate"
                      type="date"
                      value={singleDate}
                      min={isEditing ? undefined : todayIso}
                      required
                      disabled={isSubmittingException}
                      aria-invalid={singleDateHasError ? "true" : "false"}
                      aria-describedby={
                        singleDateHasError ? formErrorId : undefined
                      }
                      className={`${styles.dateInput} ${
                        singleDateHasError ? styles.dateInputError : ""
                      }`}
                      onChange={(event) => {
                        setSingleDate(event.currentTarget.value);
                        clearFormError();
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className={styles.inputsRow}>
                  <div className={styles.dateField}>
                    <div className={styles.fieldLabelRow}>
                      <label
                        htmlFor={rangeStartId}
                        className={styles.dateLabel}
                      >
                        Data de início
                      </label>
                      <span className={styles.requiredTag}>Obrigatório</span>
                    </div>
                    <input
                      ref={rangeStartRef}
                      id={rangeStartId}
                      name="rangeStart"
                      type="date"
                      value={rangeStart}
                      min={isEditing ? undefined : todayIso}
                      required
                      disabled={isSubmittingException}
                      aria-invalid={rangeStartHasError ? "true" : "false"}
                      aria-describedby={
                        rangeStartHasError ? formErrorId : undefined
                      }
                      className={`${styles.dateInput} ${
                        rangeStartHasError ? styles.dateInputError : ""
                      }`}
                      onChange={(event) => {
                        setRangeStart(event.currentTarget.value);
                        clearFormError();
                      }}
                    />
                  </div>

                  <div className={styles.dateField}>
                    <div className={styles.fieldLabelRow}>
                      <label htmlFor={rangeEndId} className={styles.dateLabel}>
                        Data de término
                      </label>
                      <span className={styles.requiredTag}>Obrigatório</span>
                    </div>
                    <input
                      ref={rangeEndRef}
                      id={rangeEndId}
                      name="rangeEnd"
                      type="date"
                      value={rangeEnd}
                      min={rangeStart || (isEditing ? undefined : todayIso)}
                      required
                      disabled={isSubmittingException}
                      aria-invalid={rangeEndHasError ? "true" : "false"}
                      aria-describedby={
                        rangeEndHasError ? formErrorId : undefined
                      }
                      className={`${styles.dateInput} ${
                        rangeEndHasError ? styles.dateInputError : ""
                      }`}
                      onChange={(event) => {
                        setRangeEnd(event.currentTarget.value);
                        clearFormError();
                      }}
                    />
                  </div>
                </div>
              )}

              <div className={styles.timeSection}>
                <div className={styles.inputsRow}>
                  <div className={styles.timeField}>
                    <div className={styles.fieldLabelRow}>
                      <label
                        htmlFor={startTimeId}
                        className={styles.dateLabel}
                      >
                        Horário de início
                      </label>
                      <span className={styles.optionalTag}>Opcional</span>
                    </div>
                    <input
                      ref={startTimeRef}
                      id={startTimeId}
                      name="startTime"
                      type="time"
                      value={startTime}
                      disabled={isSubmittingException}
                      aria-invalid={startTimeHasError ? "true" : "false"}
                      aria-describedby={
                        startTimeHasError
                          ? `${timeHintId} ${formErrorId}`
                          : timeHintId
                      }
                      className={`${styles.timeInput} ${
                        startTimeHasError ? styles.dateInputError : ""
                      }`}
                      onChange={(event) => {
                        setStartTime(event.currentTarget.value);
                        clearFormError();
                      }}
                    />
                  </div>

                  <div className={styles.timeField}>
                    <div className={styles.fieldLabelRow}>
                      <label htmlFor={endTimeId} className={styles.dateLabel}>
                        Horário de término
                      </label>
                      <span className={styles.optionalTag}>Opcional</span>
                    </div>
                    <input
                      ref={endTimeRef}
                      id={endTimeId}
                      name="endTime"
                      type="time"
                      value={endTime}
                      disabled={isSubmittingException}
                      aria-invalid={endTimeHasError ? "true" : "false"}
                      aria-describedby={
                        endTimeHasError
                          ? `${timeHintId} ${formErrorId}`
                          : timeHintId
                      }
                      className={`${styles.timeInput} ${
                        endTimeHasError ? styles.dateInputError : ""
                      }`}
                      onChange={(event) => {
                        setEndTime(event.currentTarget.value);
                        clearFormError();
                      }}
                    />
                  </div>

                  {previewDurationLabel && (
                    <span className={styles.previewBadge}>
                      {previewDurationLabel}
                    </span>
                  )}

                  <button
                    type="submit"
                    className={styles.addExceptionButton}
                    disabled={isSubmittingException}
                    aria-busy={isSubmittingException}
                  >
                    {isEditing ? <CheckIcon /> : <PlusIcon />}
                    <span>
                      {isSubmittingException
                        ? isEditing
                          ? "Atualizando..."
                          : "Adicionando..."
                        : isEditing
                          ? exceptionMode === "single"
                            ? "Salvar data"
                            : "Salvar período"
                          : exceptionMode === "single"
                            ? "Adicionar data"
                            : "Adicionar período"}
                    </span>
                  </button>
                </div>

                <p id={timeHintId} className={styles.fieldHint}>
                  Opcional — deixe os horários em branco para marcar o dia
                  inteiro.
                </p>
              </div>

              <div className={styles.reasonField}>
                <div className={styles.fieldLabelRow}>
                  <label htmlFor={reasonInputId} className={styles.dateLabel}>
                    Motivo
                  </label>
                  <span className={styles.optionalTag}>Opcional</span>
                </div>
                <input
                  id={reasonInputId}
                  name="reason"
                  type="text"
                  value={reason}
                  maxLength={255}
                  placeholder="Ex.: Viagem, compromisso familiar..."
                  disabled={isSubmittingException}
                  aria-describedby={reasonHintId}
                  className={styles.reasonInput}
                  onChange={(event) => {
                    setReason(event.currentTarget.value);
                    if (formError) setFormError("");
                  }}
                />
                <p id={reasonHintId} className={styles.fieldHint}>
                  Visível apenas para você — os líderes veem apenas o período.
                </p>
              </div>

              {hasError && (
                <div id={formErrorId} className={styles.formError} role="alert">
                  <AlertCircleIcon className={styles.errorIcon} />
                  <span>{formError}</span>
                </div>
              )}
            </form>

            {exceptions.length === 0 ? (
              <div className={styles.emptyExceptions}>
                <CalendarXIcon className={styles.emptyIcon} />
                <span>Nenhuma exceção registrada no momento.</span>
              </div>
            ) : (
              <ul
                className={styles.exceptionsList}
                aria-label="Lista de datas e períodos indisponíveis"
              >
                {exceptions.map((item) => {
                  const formattedDate = formatExceptionDisplay(item);
                  const durationLabel = formatIntervalDurationPtBr(item);
                  const typeLabel =
                    item.mode === "single"
                      ? item.isFullDay
                        ? "Dia inteiro"
                        : "Data e horário"
                      : item.isFullDay
                        ? "Período"
                        : "Período e horário";
                  const isDeletingItem = deletingExceptionId === item.id;
                  const isBeingEdited = editingException?.id === item.id;

                  return (
                    <li
                      key={item.id}
                      className={`${styles.exceptionItem} ${
                        isBeingEdited ? styles.exceptionItemEditing : ""
                      }`}
                    >
                      <div className={styles.exceptionMain}>
                        <div className={styles.exceptionDetails}>
                          <span className={styles.exceptionDateText}>
                            {formattedDate}
                          </span>
                          <span className={styles.exceptionTypeBadge}>
                            {typeLabel}
                          </span>
                        </div>
                        {item.reason && (
                          <p className={styles.exceptionReason}>
                            Motivo: {item.reason}
                          </p>
                        )}
                      </div>

                      <div className={styles.exceptionRight}>
                        <span className={styles.exceptionDurationBadge}>
                          {durationLabel}
                        </span>
                        <div className={styles.exceptionActions}>
                          <button
                            type="button"
                            aria-label={`Editar indisponibilidade de ${formattedDate}`}
                            title="Editar indisponibilidade"
                            disabled={isSubmittingException || isDeletingItem}
                            className={styles.editExceptionButton}
                            onClick={() => handleStartEditException(item)}
                          >
                            <PencilIcon />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remover indisponibilidade de ${formattedDate}`}
                            title="Remover indisponibilidade"
                            disabled={isSubmittingException || isDeletingItem}
                            aria-busy={isDeletingItem}
                            className={styles.removeExceptionButton}
                            onClick={() => handleRemoveException(item)}
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
