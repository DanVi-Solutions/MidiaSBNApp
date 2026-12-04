"use client";

import { useEffect, useId, useState } from "react";
import { CalendarCheckIcon, CheckIcon, LinkIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/ToastProvider";
import {
  disconnectGoogleCalendar,
  getGoogleCalendarStatus,
  requestGoogleCalendarAuthUrl,
  setGoogleCalendarSyncEnabled,
} from "@/features/google-calendar/services/googleCalendarService";
import styles from "./GoogleCalendarCard.module.css";

export function GoogleCalendarCard() {
  const toast = useToast();
  const headingId = useId();

  const [status, setStatus] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [busyAction, setBusyAction] = useState("");

  useEffect(() => {
    let active = true;

    getGoogleCalendarStatus().then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setStatus(res.data);
        setLoadError("");
      } else {
        setLoadError(
          res.error || "Não foi possível consultar o Google Agenda."
        );
      }
    });

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      const outcome = url.searchParams.get("googleCalendar");
      if (outcome) {
        url.searchParams.delete("googleCalendar");
        window.history.replaceState(
          null,
          "",
          `${url.pathname}${url.search}${url.hash}`
        );

        if (outcome === "connected") {
          toast.success(
            "Google Agenda conectado! Suas escalas confirmadas serão sincronizadas."
          );
        } else if (outcome === "missing_scope") {
          toast.error(
            "Marque a permissão do Google Agenda na tela do Google para concluir a sincronização."
          );
        } else if (outcome === "cancelled") {
          toast.error("Autorização do Google Agenda cancelada.");
        } else if (outcome === "error") {
          toast.error("Não foi possível concluir a conexão com o Google Agenda.");
        }
      }
    }

    return () => {
      active = false;
    };
  }, [toast]);

  const handleConnect = async () => {
    if (busyAction) return;
    setBusyAction("connect");
    const returnTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/profile`
        : undefined;
    const res = await requestGoogleCalendarAuthUrl(returnTo);
    if (res.ok && res.data?.url) {
      window.location.assign(res.data.url);
      return;
    }
    setBusyAction("");
    toast.error(
      res.error || "Não foi possível iniciar a conexão com o Google Agenda."
    );
  };

  const handleToggleSync = async (nextEnabled) => {
    if (busyAction) return;
    setBusyAction("toggle");
    const res = await setGoogleCalendarSyncEnabled(nextEnabled);
    setBusyAction("");
    if (res.ok && res.data) {
      setStatus(res.data);
      toast.success(
        nextEnabled
          ? "Sincronização com o Google Agenda ativada."
          : "Sincronização com o Google Agenda desativada."
      );
      return;
    }
    toast.error(
      res.error || "Não foi possível atualizar a sincronização agora."
    );
  };

  const handleDisconnect = async () => {
    if (busyAction) return;
    setBusyAction("disconnect");
    const res = await disconnectGoogleCalendar();
    setBusyAction("");
    if (res.ok) {
      setStatus((prev) => ({
        configured: prev?.configured ?? true,
        connected: false,
        enabled: false,
        googleEmail: null,
      }));
      toast.success("Google Agenda desconectado.");
      return;
    }
    toast.error(
      res.error || "Não foi possível desconectar o Google Agenda agora."
    );
  };

  const isBusy = Boolean(busyAction);

  return (
    <section className={styles.card} aria-labelledby={headingId}>
      <div className={styles.header}>
        <div>
          <p className={styles.eyebrow}>INTEGRAÇÕES</p>
          <h2 id={headingId} className={styles.title}>
            Google Agenda
          </h2>
          <p className={styles.subtitle}>
            Quando ativada, toda escala que você confirmar presença é adicionada
            automaticamente à sua agenda do Google.
          </p>
        </div>
        <CalendarCheckIcon className={styles.cornerIcon} />
      </div>

      <div className={styles.statusRow} aria-live="polite">
        {loadError ? (
          <p className={styles.help}>{loadError}</p>
        ) : !status ? (
          <p className={styles.help}>Verificando conexão com Google Agenda...</p>
        ) : !status.configured ? (
          <>
            <span className={styles.statusPill}>Indisponível no momento</span>
            <p className={styles.help}>
              A integração com o Google Agenda ainda não foi configurada no
              servidor.
            </p>
          </>
        ) : !status.connected ? (
          <>
            <span className={styles.statusPill}>Não conectado</span>
            <p className={styles.help}>
              Conecte sua conta Google para adicionar automaticamente na agenda
              as escalas em que você confirmar presença.
            </p>
          </>
        ) : status.enabled ? (
          <>
            <div className={styles.statusBadges}>
              <span className={`${styles.statusPill} ${styles.statusOn}`}>
                <CheckIcon />
                Sincronização ativa
              </span>
              {status.googleEmail && (
                <span className={styles.emailTag}>{status.googleEmail}</span>
              )}
            </div>
            <p className={styles.help}>
              Suas escalas confirmadas são adicionadas, atualizadas ou removidas
              automaticamente na sua Google Agenda.
            </p>
          </>
        ) : (
          <>
            <div className={styles.statusBadges}>
              <span className={styles.statusPill}>
                Sincronização desativada
              </span>
              {status.googleEmail && (
                <span className={styles.emailTag}>{status.googleEmail}</span>
              )}
            </div>
            <p className={styles.help}>
              Sua conta continua vinculada, mas novas confirmações de presença
              não estão sendo enviadas para o Google Agenda.
            </p>
          </>
        )}
      </div>

      {status?.configured && (
        <div className={styles.actions}>
          {!status.connected ? (
            <button
              type="button"
              className={styles.primaryButton}
              disabled={isBusy}
              aria-busy={busyAction === "connect"}
              onClick={handleConnect}
            >
              <LinkIcon />
              <span>
                {busyAction === "connect"
                  ? "Conectando..."
                  : "Conectar Google Agenda"}
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                className={
                  status.enabled ? styles.secondaryButton : styles.primaryButton
                }
                disabled={isBusy}
                aria-busy={busyAction === "toggle"}
                onClick={() => handleToggleSync(!status.enabled)}
              >
                {status.enabled ? (
                  <span>
                    {busyAction === "toggle"
                      ? "Desativando..."
                      : "Desativar sincronização"}
                  </span>
                ) : (
                  <>
                    <CheckIcon />
                    <span>
                      {busyAction === "toggle"
                        ? "Ativando..."
                        : "Ativar sincronização"}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                className={styles.secondaryButton}
                disabled={isBusy}
                aria-busy={busyAction === "disconnect"}
                onClick={handleDisconnect}
              >
                <span>
                  {busyAction === "disconnect"
                    ? "Desconectando..."
                    : "Desconectar conta"}
                </span>
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
