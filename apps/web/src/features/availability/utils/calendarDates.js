import {
  APP_TIME_ZONE,
  buildIsoDateTimeInZone,
  normalizeWallTime,
} from "../../schedules/utils/scheduleDates.js";

function parseIsoParts(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? "").trim());
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

function getTemporalApi() {
  return typeof globalThis !== "undefined" ? globalThis.Temporal : undefined;
}

function toEpochDay(iso) {
  const parts = parseIsoParts(iso);
  if (!parts) return 0;
  return Math.floor(
    Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000
  );
}

export function compareIsoDates(a, b) {
  const TemporalApi = getTemporalApi();
  if (TemporalApi?.PlainDate) {
    return TemporalApi.PlainDate.compare(
      TemporalApi.PlainDate.from(a),
      TemporalApi.PlainDate.from(b)
    );
  }
  return toEpochDay(a) - toEpochDay(b);
}

export function countInclusiveDays(startIso, endIso) {
  const TemporalApi = getTemporalApi();
  if (TemporalApi?.PlainDate) {
    const start = TemporalApi.PlainDate.from(startIso);
    const end = TemporalApi.PlainDate.from(endIso);
    return start.until(end, { largestUnit: "day" }).days + 1;
  }
  return toEpochDay(endIso) - toEpochDay(startIso) + 1;
}

export function countUniqueUnavailableDays(exceptions) {
  if (!Array.isArray(exceptions) || exceptions.length === 0) return 0;

  const sorted = [...exceptions].sort((left, right) => {
    const startDiff = compareIsoDates(left.startDate, right.startDate);
    if (startDiff !== 0) return startDiff;
    return compareIsoDates(left.endDate, right.endDate);
  });

  const merged = [];
  for (const item of sorted) {
    const last = merged.at(-1);
    if (!last || compareIsoDates(item.startDate, last.endDate) > 0) {
      merged.push({ startDate: item.startDate, endDate: item.endDate });
    } else if (compareIsoDates(item.endDate, last.endDate) > 0) {
      last.endDate = item.endDate;
    }
  }

  return merged.reduce(
    (total, span) => total + countInclusiveDays(span.startDate, span.endDate),
    0
  );
}

export function formatCalendarDatePtBr(iso) {
  const TemporalApi = getTemporalApi();
  if (TemporalApi?.PlainDate) {
    return TemporalApi.PlainDate.from(iso).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }

  const parts = parseIsoParts(iso);
  if (!parts) return String(iso ?? "");
  const dd = String(parts.day).padStart(2, "0");
  const mm = String(parts.month).padStart(2, "0");
  const yyyy = String(parts.year).padStart(4, "0");
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDurationDaysPtBr(days) {
  const safeDays = Math.max(0, Number(days) || 0);

  if (typeof Intl !== "undefined" && typeof Intl.DurationFormat === "function") {
    try {
      const formatter = new Intl.DurationFormat("pt-BR", { style: "long" });
      return formatter.format({ days: safeDays });
    } catch {
      // Fallback below when runtime locale data omits DurationFormat
    }
  }

  return `${safeDays} ${safeDays === 1 ? "dia" : "dias"}`;
}

export function addDaysIso(iso, deltaDays) {
  const safeDelta = Number(deltaDays) || 0;
  const TemporalApi = getTemporalApi();
  if (TemporalApi?.PlainDate) {
    try {
      return TemporalApi.PlainDate.from(iso)
        .add({ days: safeDelta })
        .toString();
    } catch {
      // Fallback below
    }
  }

  const parts = parseIsoParts(iso);
  if (!parts) return String(iso ?? "");
  const dateObj = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day + safeDelta)
  );
  const year = String(dateObj.getUTCFullYear()).padStart(4, "0");
  const month = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function buildZonedStartOfDayIso(isoDate, timeZone = APP_TIME_ZONE) {
  const cleanDate = String(isoDate ?? "").trim();
  if (!parseIsoParts(cleanDate)) return "";

  const TemporalApi = getTemporalApi();
  if (TemporalApi?.ZonedDateTime && TemporalApi?.PlainDate) {
    try {
      const zoned = TemporalApi.ZonedDateTime.from(
        `${cleanDate}T00:00:00[${timeZone}]`,
        { disambiguation: "compatible" }
      );
      return zoned.toString({ timeZoneName: "never" });
    } catch {
      // Fallback below
    }
  }

  return buildIsoDateTimeInZone(cleanDate, "00:00", timeZone);
}

export function buildZonedDateTimeIso(
  isoDate,
  wallTime,
  timeZone = APP_TIME_ZONE
) {
  const cleanDate = String(isoDate ?? "").trim();
  const cleanTime = normalizeWallTime(wallTime);
  if (!parseIsoParts(cleanDate) || !cleanTime) return "";

  const TemporalApi = getTemporalApi();
  if (TemporalApi?.PlainDate && TemporalApi?.PlainTime) {
    try {
      return TemporalApi.PlainDate.from(cleanDate)
        .toZonedDateTime({
          timeZone,
          plainTime: TemporalApi.PlainTime.from(cleanTime),
        })
        .toString({ timeZoneName: "never" });
    } catch {
      // Fallback below
    }
  }

  return buildIsoDateTimeInZone(cleanDate, cleanTime, timeZone);
}

function diffMinutesBetweenIso(startAt, endAt) {
  const TemporalApi = getTemporalApi();
  if (TemporalApi?.Instant && startAt && endAt) {
    try {
      const start = TemporalApi.Instant.from(startAt);
      const end = TemporalApi.Instant.from(endAt);
      const dur = start.until(end, { largestUnit: "minute", smallestUnit: "minute" });
      return Math.max(0, Math.round(dur.minutes));
    } catch {
      // Fallback below
    }
  }

  const startMs = Date.parse(startAt);
  const endMs = Date.parse(endAt);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return 0;
  }
  return Math.max(0, Math.round((endMs - startMs) / 60_000));
}

export function formatMinutesDurationPtBr(totalMinutes) {
  const safeMins = Math.max(0, Math.round(Number(totalMinutes) || 0));
  const days = Math.floor(safeMins / 1440);
  const hours = Math.floor((safeMins % 1440) / 60);
  const minutes = safeMins % 60;

  if (days > 0 && hours === 0 && minutes === 0) {
    return formatDurationDaysPtBr(days);
  }

  const durationParts = {
    ...(days > 0 ? { days } : {}),
    ...(hours > 0 ? { hours } : {}),
    ...(minutes > 0 || (days === 0 && hours === 0) ? { minutes } : {}),
  };

  if (typeof Intl !== "undefined" && typeof Intl.DurationFormat === "function") {
    try {
      const formatter = new Intl.DurationFormat("pt-BR", { style: "short" });
      return formatter.format(durationParts);
    } catch {
      // Fallback below
    }
  }

  const fallback = [];
  if (days > 0) fallback.push(`${days} ${days === 1 ? "dia" : "dias"}`);
  if (hours > 0) fallback.push(`${hours} h`);
  if (minutes > 0 || fallback.length === 0) fallback.push(`${minutes} min`);
  return fallback.join(", ");
}

export function formatIntervalDurationPtBr({ startAt, endAt, isFullDay, days }) {
  if (isFullDay) {
    return formatDurationDaysPtBr(days);
  }
  return formatMinutesDurationPtBr(diffMinutesBetweenIso(startAt, endAt));
}

export function formatTotalUnavailableDurationPtBr(exceptions) {
  if (!Array.isArray(exceptions) || exceptions.length === 0) {
    return formatDurationDaysPtBr(0);
  }

  const intervals = exceptions
    .map((item) => ({
      startMs: Date.parse(item?.startAt),
      endMs: Date.parse(item?.endAt),
    }))
    .filter(
      (span) =>
        !Number.isNaN(span.startMs) &&
        !Number.isNaN(span.endMs) &&
        span.endMs > span.startMs
    )
    .sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);

  if (intervals.length === 0) {
    return formatDurationDaysPtBr(countUniqueUnavailableDays(exceptions));
  }

  const merged = [];
  for (const span of intervals) {
    const last = merged.at(-1);
    if (!last || span.startMs > last.endMs) {
      merged.push({ ...span });
    } else if (span.endMs > last.endMs) {
      last.endMs = span.endMs;
    }
  }

  const totalMinutes = merged.reduce(
    (sum, span) => sum + Math.round((span.endMs - span.startMs) / 60_000),
    0
  );

  const allFullDay = exceptions.every((item) => item?.isFullDay);
  if (allFullDay && totalMinutes > 0 && totalMinutes % 1440 === 0) {
    return formatDurationDaysPtBr(totalMinutes / 1440);
  }

  return formatMinutesDurationPtBr(totalMinutes);
}

export function formatDateTimePtBrInZone(
  isoDateTime,
  timeZone = APP_TIME_ZONE
) {
  const dateObj =
    isoDateTime instanceof Date ? isoDateTime : new Date(isoDateTime);
  if (Number.isNaN(dateObj.getTime())) {
    return String(isoDateTime ?? "");
  }

  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(dateObj);
  } catch {
    return dateObj.toISOString();
  }
}
