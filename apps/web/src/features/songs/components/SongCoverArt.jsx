"use client";

import { useState } from "react";
import { MusicIcon } from "@/components/ui/icons";
import styles from "./SongsView.module.css";

export function SongCoverArt({
  coverUrl,
  alt = "",
  size = "md",
  className = "",
}) {
  const [failedUrl, setFailedUrl] = useState("");
  const safeCoverUrl =
    typeof coverUrl === "string" && /^https:\/\//i.test(coverUrl.trim())
      ? coverUrl.trim()
      : "";
  const showImage = Boolean(safeCoverUrl) && failedUrl !== safeCoverUrl;
  const sizeClass =
    size === "lg"
      ? styles.coverLg
      : size === "sm"
        ? styles.coverSm
        : styles.coverMd;

  if (!showImage) {
    return (
      <span
        className={`${styles.coverFallback} ${sizeClass} ${className}`.trim()}
        aria-hidden="true"
      >
        <MusicIcon />
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={safeCoverUrl}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      className={`${styles.coverImage} ${sizeClass} ${className}`.trim()}
      onError={() => setFailedUrl(safeCoverUrl)}
    />
  );
}

export function formatSongDuration(seconds) {
  if (!Number.isFinite(Number(seconds)) || Number(seconds) <= 0) return "";
  const total = Math.round(Number(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatLyricsSourceLabel(source) {
  if (source === "LRCLIB") return "Letra via LRCLIB";
  if (source === "MANUAL") return "Letra manual";
  return "Letra salva";
}
