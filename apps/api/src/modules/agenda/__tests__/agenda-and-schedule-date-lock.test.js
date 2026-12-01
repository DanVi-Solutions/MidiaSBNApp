import { describe, expect, jest, test } from "@jest/globals";

process.env.NODE_ENV ??= "test";
process.env.DATABASE_URL ??= "postgresql://postgres:postgres@localhost:5432/midiasbn_test";
process.env.JWT_SECRET ??= "test-jwt-secret-with-more-than-32-characters";
process.env.CREDENTIAL_NUMBER_SECRET ??= "test-credential-secret-with-more-than-32-characters";

const { ROLES } = require("../../../shared/auth/roles.js");
const { scheduleAtForSlot, slotInstant } = require("../../../shared/time/agendaSlots.js");
const { localDateOf } = require("../../../shared/time/zonedTime.js");
const { scheduleAgendaEvents } = require("../agenda.jobs.js");
const { createAgendaService } = require("../agenda.service.js");
const { createBody, updateBody } = require("../agenda.validation.js");
const { createSchedulesService } = require("../../schedules/schedules.service.js");

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const makeActor = (role, id, departmentIds = ["dept-1"]) => ({
  id,
  name: id,
  username: id,
  role,
  status: "ACTIVE",
  departmentIds,
});

describe("agenda lead time and schedule date lock", () => {
  test("scheduleAtForSlot returns exact time when advanceOneHour is false and 1h earlier when true", () => {
    const exact = scheduleAtForSlot("2026-12-10", "19:30");
    const exactExplicit = scheduleAtForSlot("2026-12-10", "19:30", { advanceOneHour: false });
    const advanced = scheduleAtForSlot("2026-12-10", "19:30", { advanceOneHour: true });

    expect(exact.getTime()).toBe(slotInstant("2026-12-10", "19:30").getTime());
    expect(exactExplicit.getTime()).toBe(exact.getTime());
    expect(advanced.getTime()).toBe(exact.getTime() - 60 * 60 * 1000);
  });

  test("agenda validation defaults advanceSchedulesByOneHour to false and accepts boolean toggles", () => {
    const createdDefault = createBody.parse({
      name: "Culto Especial",
      date: "2026-12-20",
      times: ["19:00"],
    });
    expect(createdDefault.advanceSchedulesByOneHour).toBe(false);

    const createdEnabled = createBody.parse({
      name: "Culto Especial",
      date: "2026-12-20",
      times: ["19:00"],
      advanceSchedulesByOneHour: true,
    });
    expect(createdEnabled.advanceSchedulesByOneHour).toBe(true);

    const updated = updateBody.parse({ advanceSchedulesByOneHour: false });
    expect(updated.advanceSchedulesByOneHour).toBe(false);
  });

  test("scheduleAgendaEvents uses exact event time when advanceSchedulesByOneHour is false and 1h earlier when true", async () => {
    const dateTwoDaysAhead = localDateOf(new Date(Date.now() + 2 * ONE_DAY_MS));
    const dateThreeDaysAhead = localDateOf(new Date(Date.now() + 3 * ONE_DAY_MS));

    const createdSchedules = [];
    const repository = {
      listSchedulingCandidates: jest.fn(async () => [
        {
          departmentId: "dept-1",
          syncedSlots: [],
          agendaEvent: {
            id: "agenda-exact",
            name: "Reunião Sem Antecedência",
            description: null,
            startsAt: slotInstant(dateTwoDaysAhead, "19:00"),
            times: ["19:00"],
            advanceSchedulesByOneHour: false,
          },
        },
        {
          departmentId: "dept-2",
          syncedSlots: [],
          agendaEvent: {
            id: "agenda-advance",
            name: "Culto Com Antecedência",
            description: "Chegar cedo",
            startsAt: slotInstant(dateThreeDaysAhead, "20:00"),
            times: ["20:00"],
            advanceSchedulesByOneHour: true,
          },
        },
      ]),
      createSchedules: jest.fn(async (schedules) => {
        createdSchedules.push(...schedules);
        return schedules.length;
      }),
    };

    const count = await scheduleAgendaEvents({ repository });
    expect(count).toBe(2);
    expect(createdSchedules).toHaveLength(2);

    const exactSchedule = createdSchedules.find((s) => s.agendaEventId === "agenda-exact");
    const advancedSchedule = createdSchedules.find((s) => s.agendaEventId === "agenda-advance");

    expect(exactSchedule.scheduleAt.getTime()).toBe(slotInstant(dateTwoDaysAhead, "19:00").getTime());
    expect(advancedSchedule.scheduleAt.getTime()).toBe(
      slotInstant(dateThreeDaysAhead, "20:00").getTime() - 60 * 60 * 1000,
    );
  });

  test("agendaService.update updates untouched schedules in-place when toggling advanceSchedulesByOneHour and uses new setting on reschedule", async () => {
    const gm = makeActor(ROLES.GENERAL_MANAGER, "gm-1", ["dept-1"]);
    const baseDate = localDateOf(new Date(Date.now() + 3 * ONE_DAY_MS));
    const movedDate = localDateOf(new Date(Date.now() + 4 * ONE_DAY_MS));

    let eventState = {
      id: "agenda-1",
      name: "Conferência",
      description: null,
      location: "Templo",
      startsAt: slotInstant(baseDate, "19:00"),
      times: ["19:00", "21:00"],
      published: true,
      advanceSchedulesByOneHour: false,
      createdBy: { id: "gm-1", name: "gm-1" },
      departments: [{ id: "dept-1", name: "Mídia", syncedSlots: ["19:00", "21:00"] }],
      schedules: [
        {
          id: "sched-auto",
          name: "Conferência",
          scheduleAt: slotInstant(baseDate, "19:00"), // untouched exact time
          agendaSlot: "19:00",
          published: true,
          department: { id: "dept-1", name: "Mídia" },
          assigneeIds: ["vol-1"],
        },
        {
          id: "sched-custom",
          name: "Conferência",
          scheduleAt: slotInstant(baseDate, "20:15"), // manually customized by scheduler
          agendaSlot: "21:00",
          published: true,
          department: { id: "dept-1", name: "Mídia" },
          assigneeIds: ["vol-2"],
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const repository = {
      findById: jest.fn(async () => eventState),
      countExistingDepartments: jest.fn(async () => 0),
      listSchedulingCandidates: jest.fn(async () => []),
      createSchedules: jest.fn(async () => 0),
      update: jest.fn(async (_id, payload) => {
        eventState = {
          ...eventState,
          ...payload.data,
          schedules: eventState.schedules.map((s) => {
            const move = payload.moves.find((m) => m.id === s.id);
            if (move) return { ...s, scheduleAt: move.scheduleAt, published: false };
            const timeUpdate = payload.scheduleTimeUpdates.find((u) => u.id === s.id);
            if (timeUpdate) return { ...s, scheduleAt: timeUpdate.scheduleAt };
            return s;
          }),
        };
      }),
    };

    const service = createAgendaService({
      repository,
      notifier: { to: jest.fn(async () => {}) },
    });

    // Toggle advanceSchedulesByOneHour: false -> true without changing date
    const afterToggle = await service.update(gm, "agenda-1", { advanceSchedulesByOneHour: true });
    expect(afterToggle.advanceSchedulesByOneHour).toBe(true);

    const firstCallPayload = repository.update.mock.calls[0][1];
    expect(firstCallPayload.moves).toEqual([]);
    expect(firstCallPayload.scheduleTimeUpdates).toEqual([
      {
        id: "sched-auto",
        scheduleAt: new Date(slotInstant(baseDate, "19:00").getTime() - 60 * 60 * 1000),
      },
    ]);

    // Move date while advanceSchedulesByOneHour is true
    await service.update(gm, "agenda-1", { date: movedDate });
    const secondCallPayload = repository.update.mock.calls[1][1];
    expect(secondCallPayload.moves).toEqual([
      {
        id: "sched-auto",
        scheduleAt: new Date(slotInstant(movedDate, "19:00").getTime() - 60 * 60 * 1000),
      },
      {
        id: "sched-custom",
        scheduleAt: new Date(slotInstant(movedDate, "21:00").getTime() - 60 * 60 * 1000),
      },
    ]);
  });

  test("schedulesService.update blocks date changes for agenda-linked schedules while allowing time changes on the same date", async () => {
    const scheduler = makeActor(ROLES.SCHEDULER_MANAGER, "sched-mgr-1", ["dept-1"]);
    const generalManager = makeActor(ROLES.GENERAL_MANAGER, "gm-1", ["dept-1"]);
    const baseDate = localDateOf(new Date(Date.now() + 3 * ONE_DAY_MS));
    const differentDate = localDateOf(new Date(Date.now() + 4 * ONE_DAY_MS));

    let agendaSchedule = {
      id: "sched-agenda",
      name: "Evento da Agenda",
      description: null,
      scheduleAt: slotInstant(baseDate, "19:00"),
      published: false,
      selfSignup: false,
      volunteersNeeded: null,
      recurringEventId: null,
      agendaEventId: "agenda-1",
      agendaSlot: "19:00",
      department: { id: "dept-1", name: "Mídia", hasSongs: false },
      assignments: [],
    };

    let regularSchedule = {
      id: "sched-regular",
      name: "Escala Normal",
      description: null,
      scheduleAt: slotInstant(baseDate, "19:00"),
      published: false,
      selfSignup: false,
      volunteersNeeded: null,
      recurringEventId: null,
      agendaEventId: null,
      agendaSlot: null,
      department: { id: "dept-1", name: "Mídia", hasSongs: false },
      assignments: [],
    };

    const repository = {
      findById: jest.fn(async (id) => (id === "sched-agenda" ? agendaSchedule : regularSchedule)),
      update: jest.fn(async (id, changes) => {
        if (id === "sched-agenda") {
          agendaSchedule = { ...agendaSchedule, ...changes };
          return agendaSchedule;
        }
        regularSchedule = { ...regularSchedule, ...changes };
        return regularSchedule;
      }),
      resetAfterReschedule: jest.fn(async () => {}),
    };

    const service = createSchedulesService({
      repository,
      departments: {},
      notifier: { to: jest.fn(async () => {}), safely: jest.fn(async () => {}) },
      recipients: { membersOf: jest.fn(async () => []) },
    });

    // Attempting to change date on an agenda-linked schedule must fail with 403 even for GENERAL_MANAGER
    await expect(
      service.update(generalManager, "sched-agenda", {
        scheduleAt: slotInstant(differentDate, "19:00"),
      }),
    ).rejects.toMatchObject({
      statusCode: 403,
    });

    // Changing only time on the same local date succeeds for SCHEDULER_MANAGER
    const sameDayNewTime = slotInstant(baseDate, "17:30");
    const updatedAgendaSchedule = await service.update(scheduler, "sched-agenda", {
      scheduleAt: sameDayNewTime,
    });
    expect(updatedAgendaSchedule.scheduleAt.getTime()).toBe(sameDayNewTime.getTime());

    // Changing date on a regular (non-agenda) schedule continues to succeed
    const updatedRegular = await service.update(scheduler, "sched-regular", {
      scheduleAt: slotInstant(differentDate, "19:00"),
    });
    expect(localDateOf(updatedRegular.scheduleAt)).toBe(differentDate);
  });
});
