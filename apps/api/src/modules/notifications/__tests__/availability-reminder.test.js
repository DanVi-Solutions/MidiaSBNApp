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

const { slotInstant } = require("../../../shared/time/agendaSlots.js");
const { remindAvailabilityUpdate } = require("../notifications.jobs.js");
const { createNotifier } = require("../notifications.notifier.js");
const { notification } = require("../notifications.responses.js");

function createInMemoryMarkers(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    store,
    async claim(key, value) {
      const current = store.get(key);
      if (current === undefined) {
        store.set(key, value);
        return { claimed: true };
      }
      if (current === value) return { claimed: false };
      store.set(key, value);
      return { claimed: true };
    },
  };
}

function setupReminderHarness({
  recipientIds = ["gm-1", "mgr-1", "sched-1", "vol-1"],
  pushDevices = [{ id: "sub-1", credentialId: "vol-1", endpoint: "https://push.example/1", p256dh: "k", auth: "a" }],
  initialMarkers = {},
} = {}) {
  const createdNotifications = [];
  const sentPushes = [];

  const repository = {
    everyoneWhoFillsAvailability: jest.fn(async () => recipientIds),
    createMany: jest.fn(async (rows) => {
      const saved = rows.map((row, index) => ({
        id: `00000000-0000-4000-8000-${String(createdNotifications.length + index + 1).padStart(12, "0")}`,
        ...row,
        readAt: null,
        createdAt: new Date(),
      }));
      createdNotifications.push(...saved);
      return saved;
    }),
  };

  const subscriptions = {
    findDeliverable: jest.fn(async (ids) => pushDevices.filter((sub) => ids.includes(sub.credentialId))),
    deleteMany: jest.fn(async () => {}),
  };

  const push = jest.fn(async (subscription, payload) => {
    sentPushes.push({ subscription, payload });
    return "sent";
  });

  const notifier = createNotifier({ repository, subscriptions, push });
  const markers = createInMemoryMarkers(initialMarkers);

  return { repository, markers, notifier, createdNotifications, sentPushes };
}

describe("monthly availability update reminder (1 week before month-end)", () => {
  test("does not fire before trigger day or before 09:00 BRT on trigger day", async () => {
    const { repository, markers, notifier, createdNotifications } = setupReminderHarness();

    // December has 31 days -> trigger day is 24
    const dec23Afternoon = slotInstant("2026-12-23", "15:00");
    expect(await remindAvailabilityUpdate({ repository, markers, notifier, now: dec23Afternoon })).toBe(0);

    const dec24Early = slotInstant("2026-12-24", "08:59");
    expect(await remindAvailabilityUpdate({ repository, markers, notifier, now: dec24Early })).toBe(0);

    expect(createdNotifications).toHaveLength(0);
    expect(markers.store.size).toBe(0);
  });

  test("fires once at Dec 24 09:00 BRT, delivers bell notification + push, and ignores repeat runs in the same month", async () => {
    const { repository, markers, notifier, createdNotifications, sentPushes } = setupReminderHarness();

    const dec24Trigger = slotInstant("2026-12-24", "09:00");
    const count = await remindAvailabilityUpdate({ repository, markers, notifier, now: dec24Trigger });
    // Flush async pushToDevices microtask
    await new Promise((resolve) => setImmediate(resolve));

    expect(count).toBe(4);
    expect(createdNotifications).toHaveLength(4);
    expect(createdNotifications.map((n) => n.credentialId)).toEqual(["gm-1", "mgr-1", "sched-1", "vol-1"]);
    expect(createdNotifications[0]).toMatchObject({
      type: "AVAILABILITY_UPDATE_REMINDER",
      title: "Atualize sua disponibilidade",
      link: "/availability",
      scheduleId: null,
    });
    expect(createdNotifications[0].body).toMatch(/janeiro/i);
    expect(() =>
      notification.parse({
        ...createdNotifications[0],
        createdAt: createdNotifications[0].createdAt.toISOString(),
      }),
    ).not.toThrow();

    expect(sentPushes).toHaveLength(1);
    expect(sentPushes[0].payload).toMatchObject({
      type: "AVAILABILITY_UPDATE_REMINDER",
      title: "Atualize sua disponibilidade",
      url: "/availability",
    });

    // Subsequent runs in same month do not re-send
    expect(
      await remindAvailabilityUpdate({ repository, markers, notifier, now: slotInstant("2026-12-24", "10:00") }),
    ).toBe(0);
    expect(
      await remindAvailabilityUpdate({ repository, markers, notifier, now: slotInstant("2026-12-28", "12:00") }),
    ).toBe(0);
    expect(createdNotifications).toHaveLength(4);
  });

  test("computes trigger day accurately across 30-day, 28-day Feb, and 29-day leap Feb months, and advances month to month", async () => {
    const { repository, markers, notifier, createdNotifications } = setupReminderHarness({
      recipientIds: ["vol-1"],
      pushDevices: [],
    });

    // 30-day month (November -> trigger day 23)
    expect(
      await remindAvailabilityUpdate({ repository, markers, notifier, now: slotInstant("2026-11-22", "18:00") }),
    ).toBe(0);
    expect(
      await remindAvailabilityUpdate({ repository, markers, notifier, now: slotInstant("2026-11-23", "09:00") }),
    ).toBe(1);
    expect(createdNotifications.at(-1).body).toMatch(/dezembro/i);

    // 28-day February 2027 -> trigger day 21
    expect(
      await remindAvailabilityUpdate({ repository, markers, notifier, now: slotInstant("2027-02-20", "18:00") }),
    ).toBe(0);
    expect(
      await remindAvailabilityUpdate({ repository, markers, notifier, now: slotInstant("2027-02-21", "09:00") }),
    ).toBe(1);
    expect(createdNotifications.at(-1).body).toMatch(/março/i);

    // 29-day leap February 2028 -> trigger day 22
    expect(
      await remindAvailabilityUpdate({ repository, markers, notifier, now: slotInstant("2028-02-21", "18:00") }),
    ).toBe(0);
    expect(
      await remindAvailabilityUpdate({ repository, markers, notifier, now: slotInstant("2028-02-22", "09:00") }),
    ).toBe(1);
    expect(createdNotifications.at(-1).body).toMatch(/março/i);
  });

  test("catches up if server starts on a later day inside the month-end window even before 09:00", async () => {
    const { repository, markers, notifier, createdNotifications } = setupReminderHarness({
      recipientIds: ["vol-1"],
      pushDevices: [],
    });

    const dec25Morning = slotInstant("2026-12-25", "07:00");
    expect(await remindAvailabilityUpdate({ repository, markers, notifier, now: dec25Morning })).toBe(1);
    expect(createdNotifications).toHaveLength(1);
  });
});
