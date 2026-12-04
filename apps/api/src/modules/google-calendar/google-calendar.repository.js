import { prisma } from "../../config/database.js";

const connectionSelect = {
  id: true,
  credentialId: true,
  googleEmail: true,
  calendarId: true,
  enabled: true,
  accessTokenEncrypted: true,
  refreshTokenEncrypted: true,
  tokenExpiresAt: true,
};

const assignmentSyncSelect = {
  id: true,
  credentialId: true,
  confirmedAt: true,
  changeStatus: true,
  googleCalendarEventId: true,
  schedule: {
    select: {
      id: true,
      name: true,
      description: true,
      scheduleAt: true,
      published: true,
      department: { select: { id: true, name: true } },
    },
  },
};

export const googleCalendarRepository = {
  findConnection(credentialId) {
    return prisma.googleCalendarConnection.findUnique({
      where: { credentialId },
      select: connectionSelect,
    });
  },

  upsertConnection(credentialId, data) {
    return prisma.googleCalendarConnection.upsert({
      where: { credentialId },
      create: { credentialId, ...data },
      update: data,
      select: connectionSelect,
    });
  },

  updateConnection(credentialId, data) {
    return prisma.googleCalendarConnection.update({
      where: { credentialId },
      data,
      select: connectionSelect,
    });
  },

  async deleteConnection(credentialId) {
    await prisma.googleCalendarConnection.deleteMany({ where: { credentialId } });
  },

  findAssignmentForSync(assignmentId) {
    return prisma.credentialSchedule.findUnique({
      where: { id: assignmentId },
      select: assignmentSyncSelect,
    });
  },

  findAssignmentByScheduleAndCredential(scheduleId, credentialId) {
    return prisma.credentialSchedule.findUnique({
      where: { credentialId_scheduleId: { credentialId, scheduleId } },
      select: assignmentSyncSelect,
    });
  },

  findSyncedAssignmentsOfSchedule(scheduleId) {
    return prisma.credentialSchedule.findMany({
      where: { scheduleId, googleCalendarEventId: { not: null } },
      select: assignmentSyncSelect,
    });
  },

  listUpcomingConfirmedUnsynced(credentialId, from) {
    return prisma.credentialSchedule.findMany({
      where: {
        credentialId,
        confirmedAt: { not: null },
        changeStatus: { not: "DECLINED" },
        googleCalendarEventId: null,
        schedule: { published: true, scheduleAt: { gte: from } },
      },
      select: assignmentSyncSelect,
      orderBy: { schedule: { scheduleAt: "asc" } },
    });
  },

  async setAssignmentEventId(assignmentId, googleCalendarEventId) {
    await prisma.credentialSchedule.updateMany({
      where: { id: assignmentId },
      data: { googleCalendarEventId },
    });
  },

  async clearUpcomingEventIdsOfCredential(credentialId, from) {
    await prisma.credentialSchedule.updateMany({
      where: {
        credentialId,
        googleCalendarEventId: { not: null },
        schedule: { scheduleAt: { gte: from } },
      },
      data: { googleCalendarEventId: null },
    });
  },
};
