import { describe, expect, jest, test } from "@jest/globals";

process.env.NODE_ENV ??= "test";
process.env.DATABASE_URL ??= "postgresql://postgres:postgres@localhost:5432/midiasbn_test";
process.env.JWT_SECRET ??= "test-jwt-secret-with-more-than-32-characters";
process.env.CREDENTIAL_NUMBER_SECRET ??= "test-credential-secret-with-more-than-32-characters";

jest.mock("jose", () => ({
  SignJWT: class MockSignJWT {
    setProtectedHeader() {
      return this;
    }
    setSubject() {
      return this;
    }
    setIssuedAt() {
      return this;
    }
    setExpirationTime() {
      return this;
    }
    async sign() {
      return "mock-jwt";
    }
  },
  jwtVerify: async () => ({ payload: {} }),
}));

const { ROLES } = require("../../../shared/auth/roles.js");
const { slotInstant } = require("../../../shared/time/agendaSlots.js");
const { toZoned, weekdayAndPeriodOf } = require("../../../shared/time/zonedTime.js");
const { createUnavailabilitiesService } = require("../../unavailabilities/unavailabilities.service.js");
const { createSchedulesService } = require("../schedules.service.js");
const { autoAssignBody } = require("../schedules.validation.js");

const makeActor = (role, id, departmentIds = ["dept-1"], extra = {}) => ({
  id,
  name: id,
  username: id,
  role,
  status: "ACTIVE",
  departmentIds,
  worshipService: extra.worshipService ?? null,
  availabilities: extra.availabilities ?? [],
  unavailabilities: extra.unavailabilities ?? [],
});

const allAvailableWeek = (availabilities = [{ weekday: "SUNDAY", morning: true, afternoon: true, night: true }]) =>
  availabilities;

function nextWeekdayIso(targetDayOfWeek = 7) {
  const tomorrow = toZoned(new Date(Date.now() + 24 * 60 * 60 * 1000)).toPlainDate();
  const offset = (targetDayOfWeek - tomorrow.dayOfWeek + 7) % 7;
  return tomorrow.add({ days: offset }).toString();
}

function setupSchedulesFixture({ membersList, schedulesList }) {
  const members = new Map(membersList.map((m) => [m.id, m]));
  const schedules = new Map(schedulesList.map((s) => [s.id, { ...s, assignments: [...(s.assignments || [])] }]));

  const filterAvailabilityAt = (excludeRoles = [], at, weekday) =>
    [...members.values()]
      .filter((member) => member.status !== "INACTIVE" && !excludeRoles.includes(member.role))
      .map((member) => ({
        id: member.id,
        name: member.name,
        username: member.username,
        role: member.role,
        worshipService: member.worshipService ?? null,
        availabilities: member.availabilities.filter((day) => day.weekday === weekday),
        unavailabilities: member.unavailabilities
          .filter((item) => item.startAt <= at && item.endAt > at)
          .map((item) => ({ id: item.id })),
      }));

  const repository = {
    async findById(id) {
      const s = schedules.get(id);
      return s ? { ...s, assignedCount: s.assignments.length } : null;
    },
    async findManyByIds(ids) {
      return ids
        .map((id) => schedules.get(id))
        .filter(Boolean)
        .map((s) => ({ ...s, assignedCount: s.assignments.length }));
    },
    async findMember(departmentId, credentialId) {
      const m = members.get(credentialId);
      if (!m || !m.departmentIds.includes(departmentId)) return null;
      return { id: m.id, status: m.status, role: m.role };
    },
    async addAssignment(scheduleId, credentialId) {
      const s = schedules.get(scheduleId);
      const m = members.get(credentialId);
      s.assignments.push({
        id: `asg-${scheduleId}-${credentialId}`,
        changeStatus: "NONE",
        credential: { id: m.id, name: m.name, username: m.username, role: m.role },
      });
    },
    async addAssignments(assignments) {
      for (const { scheduleId, credentialId } of assignments) {
        const s = schedules.get(scheduleId);
        const m = members.get(credentialId);
        if (!s.assignments.some((a) => a.credential.id === credentialId)) {
          s.assignments.push({
            id: `asg-${scheduleId}-${credentialId}`,
            changeStatus: "NONE",
            credential: { id: m.id, name: m.name, username: m.username, role: m.role },
          });
        }
      }
      return assignments.length;
    },
    async membersWithAvailabilityAt(_departmentId, { at, weekday, excludeRoles = [] }) {
      return filterAvailabilityAt(excludeRoles, at, weekday);
    },
    async schedulableMembersAt(_departmentId, { at, weekday, excludeRoles = [] }) {
      return filterAvailabilityAt(excludeRoles, at, weekday).filter((m) =>
        ["ACTIVE", "RECOVERING"].includes(members.get(m.id)?.status),
      );
    },
    async findAssignmentsOf(credentialIds, { from, to }) {
      const out = [];
      for (const s of schedules.values()) {
        if (s.scheduleAt < from || s.scheduleAt >= to) continue;
        for (const a of s.assignments) {
          if (credentialIds.includes(a.credential.id)) {
            out.push({ credentialId: a.credential.id, schedule: { scheduleAt: s.scheduleAt } });
          }
        }
      }
      return out;
    },
    async countUpcomingAssignments(credentialIds, from) {
      const counts = new Map();
      for (const s of schedules.values()) {
        if (s.scheduleAt < from) continue;
        for (const a of s.assignments) {
          if (credentialIds.includes(a.credential.id)) {
            counts.set(a.credential.id, (counts.get(a.credential.id) ?? 0) + 1);
          }
        }
      }
      return counts;
    },
  };

  const departments = {
    async findById(id) {
      return id === "dept-1" ? { id: "dept-1", name: "Mídia" } : null;
    },
  };

  const notifier = {
    safely: async (fn) => fn(),
    to: jest.fn(async () => {}),
    send: jest.fn(async () => {}),
    discardAboutSchedule: jest.fn(async () => {}),
    discardForEveryone: jest.fn(async () => {}),
  };

  const recipients = {
    membersOf: async () => [],
    departmentLeadersOf: async () => [],
  };

  return {
    service: createSchedulesService({ repository, departments, notifier, recipients }),
    schedules,
  };
}

describe("GENERAL_MANAGER availability, auto-assign opt-in, and timed unavailabilities", () => {
  test("autoAssignBody defaults includeSelf to false and accepts boolean toggle", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const parsedDefault = autoAssignBody.parse({
      schedules: [{ scheduleId: id, volunteers: 2 }],
    });
    expect(parsedDefault.includeSelf).toBe(false);

    const parsedOptIn = autoAssignBody.parse({
      schedules: [{ scheduleId: id, volunteers: 2 }],
      includeSelf: true,
    });
    expect(parsedOptIn.includeSelf).toBe(true);
  });

  test("GENERAL_MANAGER availability, unavailabilities, and worship service are evaluated instead of always-available", async () => {
    const sundayIso = nextWeekdayIso(7);
    const scheduleAtMorning = slotInstant(sundayIso, "10:30");
    const scheduleAtAfternoon = slotInstant(sundayIso, "15:00");
    const scheduleAtNight = slotInstant(sundayIso, "19:30");

    const gm = makeActor(ROLES.GENERAL_MANAGER, "gm-1", ["dept-1"], {
      worshipService: "SUNDAY_1030",
      availabilities: [{ weekday: "SUNDAY", morning: true, afternoon: true, night: false }],
      unavailabilities: [
        {
          id: "unav-afternoon",
          startAt: slotInstant(sundayIso, "14:00"),
          endAt: slotInstant(sundayIso, "17:00"),
        },
      ],
    });
    const gmOther = makeActor(ROLES.GENERAL_MANAGER, "gm-2", ["dept-1"], {
      availabilities: allAvailableWeek(),
    });
    const mgr = makeActor(ROLES.DEPARTMENT_MANAGER, "mgr-1", ["dept-1"], {
      availabilities: allAvailableWeek(),
    });

    const { service } = setupSchedulesFixture({
      membersList: [gm, gmOther, mgr],
      schedulesList: [
        {
          id: "sched-morning",
          name: "Culto Manhã",
          scheduleAt: scheduleAtMorning,
          published: false,
          selfSignup: false,
          volunteersNeeded: null,
          department: { id: "dept-1", name: "Mídia" },
        },
        {
          id: "sched-night",
          name: "Culto Noite",
          scheduleAt: scheduleAtNight,
          published: false,
          selfSignup: false,
          volunteersNeeded: null,
          department: { id: "dept-1", name: "Mídia" },
        },
      ],
    });

    // Self-evaluation respects worship conflict on morning
    const morningCandidates = await service.candidatesAt(gm, {
      departmentId: "dept-1",
      scheduleAt: scheduleAtMorning,
    });
    const gmMorning = morningCandidates.find((c) => c.credential.id === "gm-1");
    expect(gmMorning).toBeDefined();
    expect(gmMorning.hasWeeklyAvailability).toBe(true);
    expect(gmMorning.isUnavailable).toBe(false);
    expect(gmMorning.available).toBe(true);
    expect(gmMorning.worshipConflict).toBe(true);
    expect(gmMorning.worshipService).toBe("SUNDAY_1030");
    // Other GENERAL_MANAGER is not selectable
    expect(morningCandidates.some((c) => c.credential.id === "gm-2")).toBe(false);

    // Afternoon timed unavailability marks GM as unavailable
    const afternoonCandidates = await service.candidatesAt(gm, {
      departmentId: "dept-1",
      scheduleAt: scheduleAtAfternoon,
    });
    const gmAfternoon = afternoonCandidates.find((c) => c.credential.id === "gm-1");
    expect(gmAfternoon.hasWeeklyAvailability).toBe(true);
    expect(gmAfternoon.isUnavailable).toBe(true);
    expect(gmAfternoon.available).toBe(false);

    // Assigning GM manually produces real warnings (NO_WEEKLY_AVAILABILITY at night)
    const nightAssign = await service.assign(gm, "sched-night", "gm-1");
    expect(nightAssign.warnings).toContain("NO_WEEKLY_AVAILABILITY");

    // Morning assign includes WORSHIP_SERVICE warning
    const morningAssign = await service.assign(gm, "sched-morning", "gm-1");
    expect(morningAssign.warnings).toContain("WORSHIP_SERVICE");

    // DEPARTMENT_MANAGER still cannot see or assign GENERAL_MANAGER
    const mgrCandidates = await service.candidatesAt(mgr, {
      departmentId: "dept-1",
      scheduleAt: scheduleAtMorning,
    });
    expect(mgrCandidates.some((c) => c.credential.role === ROLES.GENERAL_MANAGER)).toBe(false);
    await expect(service.assign(mgr, "sched-morning", "gm-2")).rejects.toThrow(/líder geral/i);
  });

  test("autoAssign by GENERAL_MANAGER includes DEPARTMENT_MANAGER+down by default, and includes only self GM when includeSelf is true", async () => {
    const sundayIso = nextWeekdayIso(7);
    const scheduleAt = slotInstant(sundayIso, "19:30");

    const gm1 = makeActor(ROLES.GENERAL_MANAGER, "gm-1", ["dept-1"], { availabilities: allAvailableWeek() });
    const gm2 = makeActor(ROLES.GENERAL_MANAGER, "gm-2", ["dept-1"], { availabilities: allAvailableWeek() });
    const mgr = makeActor(ROLES.DEPARTMENT_MANAGER, "mgr-1", ["dept-1"], { availabilities: allAvailableWeek() });
    const sched = makeActor(ROLES.SCHEDULER_MANAGER, "sched-1", ["dept-1"], { availabilities: allAvailableWeek() });
    const vol = makeActor(ROLES.VOLUNTEER, "vol-1", ["dept-1"], { availabilities: allAvailableWeek() });

    const { service } = setupSchedulesFixture({
      membersList: [gm1, gm2, mgr, sched, vol],
      schedulesList: [
        {
          id: "s-1",
          name: "Culto Noite",
          scheduleAt,
          published: false,
          selfSignup: false,
          volunteersNeeded: null,
          department: { id: "dept-1", name: "Mídia" },
        },
      ],
    });

    // Without includeSelf: mgr, sched, vol (3 people) can be picked, neither gm1 nor gm2
    const defaultRun = await service.autoAssign(gm1, {
      schedules: [{ scheduleId: "s-1", volunteers: 5 }],
      dryRun: true,
      seed: 42,
      includeSelf: false,
    });
    const defaultIds = defaultRun.schedules[0].assigned.map((p) => p.credential.id);
    expect(defaultIds.sort()).toEqual(["mgr-1", "sched-1", "vol-1"]);
    expect(defaultRun.schedules[0].missing).toBe(2);

    // With includeSelf: gm1 is included alongside mgr, sched, vol (4 people), gm2 still excluded
    const selfRun = await service.autoAssign(gm1, {
      schedules: [{ scheduleId: "s-1", volunteers: 5 }],
      dryRun: true,
      seed: 42,
      includeSelf: true,
    });
    const selfIds = selfRun.schedules[0].assigned.map((p) => p.credential.id);
    expect(selfIds.sort()).toEqual(["gm-1", "mgr-1", "sched-1", "vol-1"]);
    expect(selfRun.schedules[0].missing).toBe(1);
  });

  test("autoAssign by DEPARTMENT_MANAGER includes SCHEDULER_MANAGER+down, opts self in cleanly, and never includes GENERAL_MANAGER", async () => {
    const sundayIso = nextWeekdayIso(7);
    const scheduleAt = slotInstant(sundayIso, "19:30");

    const gm = makeActor(ROLES.GENERAL_MANAGER, "gm-1", ["dept-1"], { availabilities: allAvailableWeek() });
    const mgr1 = makeActor(ROLES.DEPARTMENT_MANAGER, "mgr-1", ["dept-1"], { availabilities: allAvailableWeek() });
    const mgr2 = makeActor(ROLES.DEPARTMENT_MANAGER, "mgr-2", ["dept-1"], { availabilities: allAvailableWeek() });
    const sched = makeActor(ROLES.SCHEDULER_MANAGER, "sched-1", ["dept-1"], { availabilities: allAvailableWeek() });
    const vol = makeActor(ROLES.VOLUNTEER, "vol-1", ["dept-1"], { availabilities: allAvailableWeek() });

    const { service } = setupSchedulesFixture({
      membersList: [gm, mgr1, mgr2, sched, vol],
      schedulesList: [
        {
          id: "s-1",
          name: "Culto Noite",
          scheduleAt,
          published: false,
          selfSignup: false,
          volunteersNeeded: null,
          department: { id: "dept-1", name: "Mídia" },
        },
      ],
    });

    // Without includeSelf: only sched-1 and vol-1
    const defaultRun = await service.autoAssign(mgr1, {
      schedules: [{ scheduleId: "s-1", volunteers: 5 }],
      dryRun: true,
      seed: 7,
      includeSelf: false,
    });
    const defaultIds = defaultRun.schedules[0].assigned.map((p) => p.credential.id);
    expect(defaultIds.sort()).toEqual(["sched-1", "vol-1"]);

    // With includeSelf: mgr-1, sched-1, vol-1 — never mgr-2 and NEVER gm-1
    const selfRun = await service.autoAssign(mgr1, {
      schedules: [{ scheduleId: "s-1", volunteers: 5 }],
      dryRun: true,
      seed: 7,
      includeSelf: true,
    });
    const selfIds = selfRun.schedules[0].assigned.map((p) => p.credential.id);
    expect(selfIds.sort()).toEqual(["mgr-1", "sched-1", "vol-1"]);
    expect(selfIds).not.toContain("gm-1");
    expect(selfIds).not.toContain("mgr-2");
  });

  test("timed unavailability filters schedules inside [startAt, endAt) and leaves same-day times outside the range available", async () => {
    const targetIso = nextWeekdayIso(6); // Saturday
    const at10 = slotInstant(targetIso, "10:00");
    const at14 = slotInstant(targetIso, "14:00");
    const at16 = slotInstant(targetIso, "16:00");
    const at18 = slotInstant(targetIso, "18:00");

    const { weekday } = weekdayAndPeriodOf(at10);
    const vol = makeActor(ROLES.VOLUNTEER, "vol-1", ["dept-1"], {
      availabilities: [{ weekday, morning: true, afternoon: true, night: true }],
      unavailabilities: [
        {
          id: "u-timed",
          startAt: slotInstant(targetIso, "14:00"),
          endAt: slotInstant(targetIso, "18:00"),
        },
      ],
    });
    const mgr = makeActor(ROLES.DEPARTMENT_MANAGER, "mgr-1", ["dept-1"]);

    const { service } = setupSchedulesFixture({
      membersList: [mgr, vol],
      schedulesList: [
        {
          id: "s-10",
          name: "Manhã 10h",
          scheduleAt: at10,
          published: false,
          selfSignup: false,
          volunteersNeeded: null,
          department: { id: "dept-1", name: "Mídia" },
        },
        {
          id: "s-14",
          name: "Tarde 14h",
          scheduleAt: at14,
          published: false,
          selfSignup: false,
          volunteersNeeded: null,
          department: { id: "dept-1", name: "Mídia" },
        },
        {
          id: "s-16",
          name: "Tarde 16h",
          scheduleAt: at16,
          published: false,
          selfSignup: false,
          volunteersNeeded: null,
          department: { id: "dept-1", name: "Mídia" },
        },
        {
          id: "s-18",
          name: "Noite 18h",
          scheduleAt: at18,
          published: false,
          selfSignup: false,
          volunteersNeeded: null,
          department: { id: "dept-1", name: "Mídia" },
        },
      ],
    });

    const autoResult = await service.autoAssign(mgr, {
      schedules: [
        { scheduleId: "s-10", volunteers: 1 },
        { scheduleId: "s-14", volunteers: 1 },
        { scheduleId: "s-16", volunteers: 1 },
        { scheduleId: "s-18", volunteers: 1 },
      ],
      dryRun: true,
      seed: 1,
    });

    const byId = Object.fromEntries(autoResult.schedules.map((s) => [s.schedule.id, s]));
    expect(byId["s-10"].assigned.map((a) => a.credential.id)).toEqual(["vol-1"]);
    expect(byId["s-14"].assigned).toEqual([]);
    expect(byId["s-16"].assigned).toEqual([]);
    expect(byId["s-18"].assigned.map((a) => a.credential.id)).toEqual(["vol-1"]);
  });

  test("unavailabilitiesService.create reports conflicting assignments only inside [startAt, endAt)", async () => {
    const targetIso = nextWeekdayIso(6);
    const startAt = slotInstant(targetIso, "14:00");
    const endAt = slotInstant(targetIso, "18:00");

    const vol = makeActor(ROLES.VOLUNTEER, "vol-1", ["dept-1"]);
    const assignments = [
      {
        id: "asg-10",
        schedule: { id: "s-10", name: "Ensaio 10h", scheduleAt: slotInstant(targetIso, "10:00"), department: { id: "dept-1", name: "Mídia" } },
      },
      {
        id: "asg-15",
        schedule: { id: "s-15", name: "Ensaio 15h", scheduleAt: slotInstant(targetIso, "15:00"), department: { id: "dept-1", name: "Mídia" } },
      },
      {
        id: "asg-18",
        schedule: { id: "s-18", name: "Culto 18h", scheduleAt: slotInstant(targetIso, "18:00"), department: { id: "dept-1", name: "Mídia" } },
      },
    ];

    const unavailService = createUnavailabilitiesService({
      repository: {
        create: async (_credentialId, data) => ({ id: "u-1", ...data }),
        findAssignmentsDuring: async (_credentialId, range) =>
          assignments.filter((a) => a.schedule.scheduleAt >= range.startAt && a.schedule.scheduleAt < range.endAt),
      },
      credentials: { findById: async (id) => ({ id, name: "Voluntário" }) },
      departments: { findById: async () => null },
      notifier: { safely: async (fn) => fn(), send: jest.fn(async () => {}) },
      recipients: { scheduleManagersOf: async () => ["mgr-1"] },
    });

    const created = await unavailService.create(vol, { startAt, endAt, reason: "Compromisso" });
    expect(created.conflictingAssignments.map((a) => a.id)).toEqual(["asg-15"]);
  });
});
