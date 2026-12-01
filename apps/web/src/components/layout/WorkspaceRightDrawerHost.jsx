"use client";

import { AgendaEventFormDrawer } from "@/features/agenda/components/AgendaEventFormDrawer";
import { AgendaExportDrawer } from "@/features/agenda/components/AgendaExportDrawer";
import { DemandDetailDrawer } from "@/features/demands/components/DemandDetailDrawer";
import { DemandFormDrawer } from "@/features/demands/components/DemandFormDrawer";
import { MinistryAssignLeaderDrawer } from "@/features/ministries/components/MinistryAssignLeaderDrawer";
import { MinistryFormDrawer } from "@/features/ministries/components/MinistryFormDrawer";
import { ParticipantFormDrawer } from "@/features/participants/components/ParticipantFormDrawer";
import { RecurringEventFormDrawer } from "@/features/recurring-events/components/RecurringEventFormDrawer";
import { AutoAssignDrawer } from "@/features/schedules/components/AutoAssignDrawer";
import { ReplaceDeclinedDrawer } from "@/features/schedules/components/ReplaceDeclinedDrawer";
import { ScheduleFormDrawer } from "@/features/schedules/components/ScheduleFormDrawer";
import { SubstitutionDrawer } from "@/features/schedules/components/SubstitutionDrawer";
import { SongCopySetDrawer } from "@/features/songs/components/SongCopySetDrawer";
import { SongLyricsDrawer } from "@/features/songs/components/SongLyricsDrawer";
import { SongPickerDrawer } from "@/features/songs/components/SongPickerDrawer";
import { UpcomingSetlistsDrawer } from "@/features/songs/components/UpcomingSetlistsDrawer";

export function WorkspaceRightDrawerHost({ activeDrawer, onCloseDrawer }) {
  if (!activeDrawer?.type) return null;

  const { type, key, payload = {} } = activeDrawer;
  const handleClose = () => onCloseDrawer?.(key);

  switch (type) {
    case "agenda-export":
      return (
        <AgendaExportDrawer
          key={key}
          events={payload.events}
          monthOptions={payload.monthOptions}
          defaultMonth={payload.defaultMonth}
          onClose={handleClose}
        />
      );
    case "agenda-event-form":
      return (
        <AgendaEventFormDrawer
          key={key}
          mode={payload.mode}
          event={payload.event}
          window={payload.window}
          onSaved={payload.onSaved}
          onClose={handleClose}
        />
      );
    case "demand-detail":
      return (
        <DemandDetailDrawer
          key={key}
          demand={payload.demand}
          onRequestDelete={payload.onRequestDelete}
          onClose={handleClose}
        />
      );
    case "demand-form":
      return (
        <DemandFormDrawer
          key={key}
          mode={payload.mode}
          demand={payload.demand}
          defaultDepartmentId={payload.defaultDepartmentId}
          onClose={handleClose}
        />
      );
    case "ministry-form":
      return (
        <MinistryFormDrawer
          key={key}
          mode={payload.mode}
          ministry={payload.ministry}
          onClose={handleClose}
        />
      );
    case "ministry-assign":
      return (
        <MinistryAssignLeaderDrawer
          key={key}
          ministryId={payload.ministryId}
          onClose={handleClose}
        />
      );
    case "participant-form":
      return (
        <ParticipantFormDrawer
          key={key}
          mode={payload.mode}
          participant={payload.participant}
          preset={payload.preset}
          onCreated={payload.onCreated}
          onClose={handleClose}
        />
      );
    case "recurring-event-form":
      return (
        <RecurringEventFormDrawer
          key={key}
          mode={payload.mode}
          event={payload.event}
          onClose={handleClose}
        />
      );
    case "substitution":
      return (
        <SubstitutionDrawer
          key={key}
          request={payload.request}
          onClose={handleClose}
        />
      );
    case "schedule-form":
      return (
        <ScheduleFormDrawer
          key={key}
          mode={payload.mode}
          event={payload.event}
          scheduleWindow={payload.scheduleWindow}
          onClose={handleClose}
        />
      );
    case "replace-declined":
      return (
        <ReplaceDeclinedDrawer
          key={key}
          event={payload.event}
          person={payload.person}
          onClose={handleClose}
        />
      );
    case "auto-assign":
      return (
        <AutoAssignDrawer
          key={key}
          schedules={payload.schedules}
          onClose={handleClose}
        />
      );
    case "song-picker":
      return (
        <SongPickerDrawer
          key={key}
          mode={payload.mode}
          schedule={payload.schedule}
          song={payload.song}
          onSaved={payload.onSaved}
          onClose={handleClose}
        />
      );
    case "song-lyrics":
      return (
        <SongLyricsDrawer
          key={key}
          schedule={payload.schedule}
          song={payload.song}
          canManage={Boolean(payload.canManage)}
          onClose={handleClose}
        />
      );
    case "song-copy-set":
      return (
        <SongCopySetDrawer
          key={key}
          sourceSchedule={payload.sourceSchedule}
          targetSchedules={payload.targetSchedules}
          onClose={handleClose}
        />
      );
    case "song-upcoming-setlists":
      return (
        <UpcomingSetlistsDrawer
          key={key}
          schedules={payload.schedules}
          selectedScheduleId={payload.selectedScheduleId}
          onSelectSchedule={payload.onSelectSchedule}
          onClose={handleClose}
        />
      );
    default:
      return null;
  }
}
