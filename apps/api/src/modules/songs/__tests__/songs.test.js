import { describe, expect, jest, test } from "@jest/globals";

process.env.NODE_ENV ??= "test";
process.env.DATABASE_URL ??= "postgresql://postgres:postgres@localhost:5432/midiasbn_test";
process.env.JWT_SECRET ??= "test-jwt-secret-with-more-than-32-characters";
process.env.CREDENTIAL_NUMBER_SECRET ??= "test-credential-secret-with-more-than-32-characters";

const { ROLES } = require("../../../shared/auth/roles.js");
const { createDepartmentsService } = require("../../departments/departments.service.js");
const { createMusicCatalogClient, cleanTrackTitle, stripLrcTimestamps } = require("../songs.external.js");
const { toUpcomingWorshipSchedule } = require("../songs.repository.js");
const { createSongsService } = require("../songs.service.js");
const { createSongItemBody, updateSongItemBody } = require("../songs.validation.js");

const makeActor = (role, id, departmentIds = []) => ({
  id,
  name: id,
  username: id,
  role,
  status: "ACTIVE",
  departmentIds,
});

function setupSongsFixture() {
  const departments = new Map([
    ["dept-louvor", { id: "dept-louvor", name: "Louvor", hasSongs: true }],
    ["dept-media", { id: "dept-media", name: "Mídia", hasSongs: false }],
  ]);

  const people = new Map([
    ["dev-1", makeActor(ROLES.DEVELOPER, "dev-1")],
    ["admin-1", makeActor(ROLES.ADMINISTRATOR, "admin-1")],
    ["gm-louvor", makeActor(ROLES.GENERAL_MANAGER, "gm-louvor", ["dept-louvor"])],
    ["mgr-louvor", makeActor(ROLES.DEPARTMENT_MANAGER, "mgr-louvor", ["dept-louvor"])],
    ["sched-louvor", makeActor(ROLES.SCHEDULER_MANAGER, "sched-louvor", ["dept-louvor"])],
    ["vol-louvor-a", makeActor(ROLES.VOLUNTEER, "vol-louvor-a", ["dept-louvor"])],
    ["vol-louvor-b", makeActor(ROLES.VOLUNTEER, "vol-louvor-b", ["dept-louvor"])],
    ["vol-louvor-unconfirmed", makeActor(ROLES.VOLUNTEER, "vol-louvor-unconfirmed", ["dept-louvor"])],
    ["vol-louvor-declined", makeActor(ROLES.VOLUNTEER, "vol-louvor-declined", ["dept-louvor"])],
    ["sched-louvor-unconfirmed", makeActor(ROLES.SCHEDULER_MANAGER, "sched-louvor-unconfirmed", ["dept-louvor"])],
    ["mgr-media", makeActor(ROLES.DEPARTMENT_MANAGER, "mgr-media", ["dept-media"])],
    ["vol-media", makeActor(ROLES.VOLUNTEER, "vol-media", ["dept-media"])],
  ]);

  const confirmedAt = new Date("2026-12-01T10:00:00Z");

  const schedules = new Map([
    [
      "sched-louvor-morning",
      {
        id: "sched-louvor-morning",
        name: "Culto de Domingo · Manhã",
        description: "Culto matinal",
        scheduleAt: new Date("2026-12-06T12:00:00Z"),
        published: true,
        departmentId: "dept-louvor",
        credentials: [
          { credentialId: "vol-louvor-a", changeStatus: "NONE", confirmedAt },
          { credentialId: "vol-louvor-unconfirmed", changeStatus: "NONE", confirmedAt: null },
          { credentialId: "sched-louvor-unconfirmed", changeStatus: "NONE", confirmedAt: null },
          { credentialId: "vol-louvor-declined", changeStatus: "DECLINED", confirmedAt: null },
        ],
        songs: [],
      },
    ],
    [
      "sched-louvor-night",
      {
        id: "sched-louvor-night",
        name: "Culto de Domingo · Noite",
        description: null,
        scheduleAt: new Date("2026-12-06T21:00:00Z"),
        published: true,
        departmentId: "dept-louvor",
        credentials: [
          { credentialId: "sched-louvor", changeStatus: "NONE", confirmedAt },
          { credentialId: "vol-louvor-b", changeStatus: "NONE", confirmedAt },
        ],
        songs: [],
      },
    ],
    [
      "sched-louvor-draft",
      {
        id: "sched-louvor-draft",
        name: "Ensaio Especial",
        description: null,
        scheduleAt: new Date("2026-12-10T22:00:00Z"),
        published: false,
        departmentId: "dept-louvor",
        credentials: [{ credentialId: "sched-louvor", changeStatus: "NONE", confirmedAt }],
        songs: [],
      },
    ],
    [
      "sched-media-morning",
      {
        id: "sched-media-morning",
        name: "Projeção Domingo",
        description: null,
        scheduleAt: new Date("2026-12-06T12:00:00Z"),
        published: true,
        departmentId: "dept-media",
        credentials: [{ credentialId: "vol-media", changeStatus: "NONE", confirmedAt }],
        songs: [],
      },
    ],
  ]);

  let seq = 1;

  const hydrateSong = (song) => ({
    ...song,
    addedBy:
      song.addedById && people.get(song.addedById)?.role !== ROLES.DEVELOPER
        ? { id: song.addedById, name: people.get(song.addedById).name }
        : null,
  });

  const repository = {
    async findSongsDepartment() {
      const dept = [...departments.values()].find((item) => item.hasSongs);
      return dept ? { id: dept.id, name: dept.name } : null;
    },

    async findScheduleForSongAccess(scheduleId) {
      const row = schedules.get(scheduleId);
      if (!row) return null;
      return {
        id: row.id,
        name: row.name,
        description: row.description,
        scheduleAt: row.scheduleAt,
        published: row.published,
        departmentId: row.departmentId,
        department: departments.get(row.departmentId) ?? null,
        credentials: row.credentials,
      };
    },

    async listUpcomingWorshipSchedules({ from }) {
      return [...schedules.values()]
        .filter((s) => s.published && s.scheduleAt >= from && departments.get(s.departmentId)?.hasSongs)
        .sort((a, b) => a.scheduleAt - b.scheduleAt)
        .map((row) =>
          toUpcomingWorshipSchedule({
            ...row,
            department: departments.get(row.departmentId),
            songs: row.songs
              .slice()
              .sort((a, b) => a.position - b.position)
              .map((song) => ({
                ...song,
                addedBy: song.addedById ? people.get(song.addedById) ?? null : null,
              })),
          }),
        );
    },

    async listSongsByScheduleId(scheduleId) {
      const row = schedules.get(scheduleId);
      if (!row) return [];
      return row.songs
        .slice()
        .sort((a, b) => a.position - b.position)
        .map(hydrateSong);
    },

    async findSongById(songId) {
      for (const row of schedules.values()) {
        const song = row.songs.find((item) => item.id === songId);
        if (song) return hydrateSong(song);
      }
      return null;
    },

    async addSong(scheduleId, data) {
      const row = schedules.get(scheduleId);
      const now = new Date().toISOString();
      const song = {
        id: `song-${seq++}`,
        scheduleId,
        position: row.songs.length,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      row.songs.push(song);
      return hydrateSong(song);
    },

    async updateSong(songId, data) {
      for (const row of schedules.values()) {
        const idx = row.songs.findIndex((s) => s.id === songId);
        if (idx !== -1) {
          Object.assign(row.songs[idx], data, { updatedAt: new Date().toISOString() });
          return hydrateSong(row.songs[idx]);
        }
      }
      return null;
    },

    async reorderSongs(scheduleId, songIds) {
      const row = schedules.get(scheduleId);
      row.songs.forEach((song) => {
        song.position = songIds.indexOf(song.id);
      });
      return this.listSongsByScheduleId(scheduleId);
    },

    async removeSong(scheduleId, songId) {
      const row = schedules.get(scheduleId);
      row.songs = row.songs.filter((s) => s.id !== songId);
      row.songs.forEach((song, idx) => {
        song.position = idx;
      });
    },

    async copySongsToSchedule({ sourceScheduleId, targetScheduleId, mode = "replace", addedById }) {
      const source = schedules.get(sourceScheduleId);
      const target = schedules.get(targetScheduleId);
      const orderedSource = source.songs.slice().sort((a, b) => a.position - b.position);
      if (mode === "replace") {
        target.songs = [];
      }
      const basePos = target.songs.length;
      const now = new Date().toISOString();
      orderedSource.forEach((song, idx) => {
        target.songs.push({
          ...song,
          id: `song-${seq++}`,
          scheduleId: targetScheduleId,
          position: basePos + idx,
          addedById,
          createdAt: now,
          updatedAt: now,
        });
      });
      return this.listSongsByScheduleId(targetScheduleId);
    },
  };

  const catalog = {
    searchTracks: jest.fn(async (q) => [{ deezerTrackId: "123", title: q, artist: "Morada" }]),
    fetchLyrics: jest.fn(async () => ({ lyrics: "Santo Espírito...", source: "LRCLIB", sourceUrl: null })),
    getTrackPreview: jest.fn(async (id) => ({ previewUrl: `https://cdn.deezer.com/${id}.mp3` })),
    fetchTrackDetails: jest.fn(async () => ({ bpm: 72, musicalKey: "G" })),
  };

  return {
    people,
    catalog,
    service: createSongsService({
      repository,
      catalog,
      now: () => new Date("2026-12-06T08:00:00Z"),
    }),
  };
}

describe("songsService per-schedule permissions and upcoming cultos", () => {
  test("enforces exact per-schedule song permissions and exposes upcoming worship services to all users", async () => {
    const { people, service, catalog } = setupSongsFixture();
    const volA = people.get("vol-louvor-a");
    const volB = people.get("vol-louvor-b");
    const volUnconfirmed = people.get("vol-louvor-unconfirmed");
    const volDeclined = people.get("vol-louvor-declined");
    const schedLouvor = people.get("sched-louvor");
    const schedUnconfirmed = people.get("sched-louvor-unconfirmed");
    const mgrLouvor = people.get("mgr-louvor");
    const gmLouvor = people.get("gm-louvor");
    const volMedia = people.get("vol-media");
    const mgrMedia = people.get("mgr-media");
    const dev = people.get("dev-1");
    const admin = people.get("admin-1");

    // 1. Assigned volunteer CAN search catalog, lookup lyrics, and add/edit/reorder/remove on THEIR assigned schedule
    const results = await service.searchCatalog(volA, { scheduleId: "sched-louvor-morning", q: "Lugar Secreto" });
    expect(results).toHaveLength(1);
    expect(catalog.searchTracks).toHaveBeenCalledWith("Lugar Secreto");

    const s1 = await service.addSong(volA, "sched-louvor-morning", {
      title: "Lugar Secreto",
      artist: "Gabriela Rocha",
      musicalKey: "G",
      bpm: 68,
      lyrics: "Tu és tudo o que eu mais quero",
      lyricsSource: "VAGALUME",
    });
    expect(s1.bpm).toBe(68);

    // 2. Same volunteer CANNOT manage songs on another schedule where they are NOT assigned
    await expect(
      service.addSong(volA, "sched-louvor-night", { title: "Bondade de Deus", artist: "Isaías Saad" }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      service.searchCatalog(volA, { scheduleId: "sched-louvor-night", q: "Bondade" }),
    ).rejects.toMatchObject({ statusCode: 403 });

    // 3. Assigned volunteer WITHOUT confirmedAt and declined volunteer CANNOT manage songs
    await expect(
      service.addSong(volUnconfirmed, "sched-louvor-morning", { title: "Caminho no Deserto", artist: "Soraya" }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      service.addSong(volDeclined, "sched-louvor-morning", { title: "Caminho no Deserto", artist: "Soraya" }),
    ).rejects.toMatchObject({ statusCode: 403 });

    // 4. SCHEDULER_MANAGER CANNOT manage songs when NOT assigned or NOT confirmed on that specific schedule
    await expect(
      service.addSong(schedLouvor, "sched-louvor-morning", { title: "Ao Único", artist: "Aline Barros" }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      service.addSong(schedUnconfirmed, "sched-louvor-morning", { title: "Ao Único", artist: "Aline Barros" }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      service.updateSong(schedLouvor, "sched-louvor-morning", s1.id, { musicalKey: "A" }),
    ).rejects.toMatchObject({ statusCode: 403 });

    // 5. SCHEDULER_MANAGER CAN manage songs when THEY ARE assigned to that schedule (including draft)
    const nightSong = await service.addSong(schedLouvor, "sched-louvor-night", {
      title: "Ousado Amor",
      artist: "Isaías Saad",
      lyrics: "Antes de eu falar",
      lyricsSource: "LRCLIB",
    });
    expect(nightSong.title).toBe("Ousado Amor");
    await service.addSong(schedLouvor, "sched-louvor-draft", {
      title: "Ensaio",
      artist: "Banda",
    });

    // 6. DEPARTMENT_MANAGER & GENERAL_MANAGER of that ministry CAN manage any schedule of their ministry even unassigned
    const s2 = await service.addSong(mgrLouvor, "sched-louvor-morning", {
      title: "Bondade de Deus",
      artist: "Isaías Saad",
      musicalKey: "A",
      lyrics: "Te amo Deus",
      lyricsSource: "LRCLIB",
    });
    await service.updateSong(gmLouvor, "sched-louvor-morning", s2.id, { notes: "Subir 1 tom no final" });

    // 7. Reorder validates exact IDs
    await expect(
      service.reorderSongs(volA, "sched-louvor-morning", { songIds: [s1.id] }),
    ).rejects.toMatchObject({ statusCode: 422 });
    const reordered = await service.reorderSongs(volA, "sched-louvor-morning", { songIds: [s2.id, s1.id] });
    expect(reordered.map((s) => s.id)).toEqual([s2.id, s1.id]);

    // 8. Members & leaders from OTHER ministries (or schedules with hasSongs: false) CANNOT manage songs
    await expect(
      service.addSong(mgrMedia, "sched-louvor-morning", { title: "X", artist: "Y" }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      service.addSong(volMedia, "sched-media-morning", { title: "X", artist: "Y" }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      service.addSong(admin, "sched-media-morning", { title: "X", artist: "Y" }),
    ).rejects.toMatchObject({ statusCode: 403 });

    // 9. DEVELOPER / ADMINISTRATOR CAN manage songs on hasSongs ministries; developer identity is stripped
    const devSong = await service.addSong(dev, "sched-louvor-morning", {
      title: "Santo Pra Sempre",
      artist: "Gabriel Guedes",
    });
    expect(devSong.addedBy).toBeNull();
    await service.removeSong(volB, "sched-louvor-night", nightSong.id);

    // 10. Any user (e.g. Media volunteer) can view upcoming published worship schedules and responsible department
    const upcoming = await service.listUpcoming(volMedia);
    expect(upcoming.musicDepartment).toEqual({ id: "dept-louvor", name: "Louvor" });
    expect(upcoming.schedules.map((s) => s.id)).toEqual(["sched-louvor-morning", "sched-louvor-night"]);
    expect(upcoming.schedules[0].songs.map((s) => s.title)).toEqual([
      "Bondade de Deus",
      "Lugar Secreto",
      "Santo Pra Sempre",
    ]);

    // 11. Copy set permissions:
    // - Unassigned or unconfirmed scheduler manager / volunteer CANNOT paste set onto sched-louvor-morning
    await expect(
      service.copySet(schedLouvor, "sched-louvor-morning", {
        sourceScheduleId: "sched-louvor-night",
        mode: "replace",
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    await expect(
      service.copySet(volUnconfirmed, "sched-louvor-morning", {
        sourceScheduleId: "sched-louvor-night",
        mode: "replace",
      }),
    ).rejects.toMatchObject({ statusCode: 403 });

    // - Assigned & confirmed volunteer CAN paste set from another schedule onto THEIR assigned schedule (preserving bpm)
    const copiedSongs = await service.copySet(volB, "sched-louvor-night", {
      sourceScheduleId: "sched-louvor-morning",
      mode: "replace",
    });
    expect(copiedSongs.map((s) => s.title)).toEqual([
      "Bondade de Deus",
      "Lugar Secreto",
      "Santo Pra Sempre",
    ]);
    expect(copiedSongs.find((s) => s.title === "Lugar Secreto")?.bpm).toBe(68);

    // - Append mode keeps existing songs and adds copied ones after
    const appendedSongs = await service.copySet(mgrLouvor, "sched-louvor-night", {
      sourceScheduleId: "sched-louvor-morning",
      mode: "append",
    });
    expect(appendedSongs).toHaveLength(6);
  });

  test("enforces at most one department with hasSongs enabled", async () => {
    const depts = new Map([
      ["d1", { id: "d1", name: "Louvor", description: null, hasDemands: false, hasSongs: true, membersCount: 0 }],
      ["d2", { id: "d2", name: "Mídia", description: null, hasDemands: true, hasSongs: false, membersCount: 0 }],
    ]);

    const deptRepo = {
      async findById(id) {
        return depts.get(id) ?? null;
      },
      async findSongsDepartment() {
        const match = [...depts.values()].find((d) => d.hasSongs);
        return match ? { id: match.id, name: match.name } : null;
      },
      async create(data) {
        const created = { id: "d3", membersCount: 0, ...data };
        depts.set(created.id, created);
        return created;
      },
      async update(id, data) {
        const next = { ...depts.get(id), ...data };
        depts.set(id, next);
        return next;
      },
    };

    const deptService = createDepartmentsService({ repository: deptRepo });
    const admin = makeActor(ROLES.ADMINISTRATOR, "admin-1");

    await expect(deptService.create(admin, { name: "Coral", hasSongs: true })).rejects.toMatchObject({
      statusCode: 409,
    });
    await expect(deptService.update(admin, "d2", { hasSongs: true })).rejects.toMatchObject({
      statusCode: 409,
    });

    await deptService.update(admin, "d1", { hasSongs: false });
    const updated = await deptService.update(admin, "d2", { hasSongs: true });
    expect(updated.hasSongs).toBe(true);
  });
});

describe("musicCatalogClient (Deezer + LRCLIB)", () => {
  test("normalizes Deezer tracks and fetches LRCLIB lyrics with cleaned titles and stripped LRC timestamps", async () => {
    expect(cleanTrackTitle("Bondade de Deus (Ao Vivo)")).toBe("Bondade de Deus");
    expect(stripLrcTimestamps("[00:12.34] Te amo Deus\n[00:16.00] Tua graça não falha")).toBe(
      "Te amo Deus\nTua graça não falha",
    );

    const fetchImpl = jest.fn(async (url) => {
      if (url.startsWith("https://api.deezer.com/search/track")) {
        return {
          ok: true,
          json: async () => ({
            data: [
              {
                id: 98765,
                title: "Bondade de Deus (Ao Vivo)",
                title_short: "Bondade de Deus",
                link: "https://www.deezer.com/track/98765",
                duration: 312,
                preview: "https://cdn.deezer.com/preview.mp3",
                artist: { name: "Isaías Saad" },
                album: { title: "Ao Vivo", cover_medium: "https://cdn.deezer.com/cover.jpg" },
              },
            ],
          }),
        };
      }

      if (url.startsWith("https://lrclib.net/api/get")) {
        return { ok: false, status: 404, json: async () => ({}) };
      }

      if (url.startsWith("https://lrclib.net/api/search")) {
        return {
          ok: true,
          json: async () => [
            {
              id: 1,
              instrumental: false,
              plainLyrics: "",
              syncedLyrics: "[00:05.10] Te amo Deus\n[00:10.20] Tua graça me basta",
            },
          ],
        };
      }

      return { ok: false, status: 404, json: async () => ({}) };
    });

    const client = createMusicCatalogClient({ fetchImpl });
    const tracks = await client.searchTracks("Bondade de Deus");
    expect(tracks).toEqual([
      {
        deezerTrackId: "98765",
        title: "Bondade de Deus (Ao Vivo)",
        titleShort: "Bondade de Deus",
        artist: "Isaías Saad",
        album: "Ao Vivo",
        coverUrl: "https://cdn.deezer.com/cover.jpg",
        deezerLink: "https://www.deezer.com/track/98765",
        durationSeconds: 312,
        previewUrl: "https://cdn.deezer.com/preview.mp3",
      },
    ]);

    const lyrics = await client.fetchLyrics({
      title: "Bondade de Deus (Ao Vivo)",
      artist: "Isaías Saad",
      duration: 312,
    });
    expect(lyrics).toEqual({
      lyrics: "Te amo Deus\nTua graça me basta",
      source: "LRCLIB",
      sourceUrl: null,
    });
  });

  test("fetches fresh Deezer 30s preview URL by track ID and handles missing/invalid IDs", async () => {
    const fetchImpl = jest.fn(async (url) => {
      if (url === "https://api.deezer.com/track/98765") {
        return {
          ok: true,
          json: async () => ({ preview: "https://cdn-preview.deezer.com/fresh.mp3" }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    const client = createMusicCatalogClient({ fetchImpl });
    expect(await client.getTrackPreview("98765")).toEqual({
      previewUrl: "https://cdn-preview.deezer.com/fresh.mp3",
    });
    expect(await client.getTrackPreview("99999")).toEqual({ previewUrl: null });
    expect(await client.getTrackPreview("not-a-number")).toEqual({ previewUrl: null });
  });

  test("fetches BPM and musical key from Deezer + ReccoBeats with Deezer BPM fallback", async () => {
    const fetchImpl = jest.fn(async (url) => {
      if (url === "https://api.deezer.com/track/98765") {
        return {
          ok: true,
          json: async () => ({ bpm: 71.4, isrc: "BR1234567890" }),
        };
      }
      if (url === "https://api.reccobeats.com/v1/audio-features?ids=BR1234567890") {
        return {
          ok: true,
          json: async () => ({ content: [{ tempo: 72.6, key: 7, mode: 1 }] }),
        };
      }
      if (url === "https://api.deezer.com/track/55555") {
        return {
          ok: true,
          json: async () => ({ bpm: 128.2, isrc: "US9999999999" }),
        };
      }
      if (url === "https://api.reccobeats.com/v1/audio-features?ids=US9999999999") {
        return { ok: false, status: 503, json: async () => ({}) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    const client = createMusicCatalogClient({ fetchImpl });
    expect(await client.fetchTrackDetails("98765")).toEqual({ bpm: 73, musicalKey: "G" });
    expect(await client.fetchTrackDetails("55555")).toEqual({ bpm: 128, musicalKey: null });
    expect(await client.fetchTrackDetails("invalid")).toEqual({ bpm: null, musicalKey: null });
  });

  test("validates bpm, coverUrl and deezerLink on create and update", () => {
    const validBase = {
      title: "Bondade de Deus",
      artist: "Isaías Saad",
    };

    expect(
      createSongItemBody.safeParse({
        ...validBase,
        bpm: 72,
        coverUrl: "https://cdn-images.dzcdn.net/images/cover/abc/250x250-000000-80-0-0.jpg",
        deezerLink: "https://www.deezer.com/track/98765",
      }).success,
    ).toBe(true);

    expect(createSongItemBody.safeParse({ ...validBase, bpm: 10 }).success).toBe(false);
    expect(createSongItemBody.safeParse({ ...validBase, bpm: 301 }).success).toBe(false);
    expect(createSongItemBody.safeParse({ ...validBase, bpm: 72.5 }).success).toBe(false);

    expect(
      createSongItemBody.safeParse({
        ...validBase,
        coverUrl: null,
        deezerLink: "https://deezer.page.link/abc",
      }).success,
    ).toBe(true);

    expect(
      createSongItemBody.safeParse({
        ...validBase,
        coverUrl: "",
        deezerLink: undefined,
      }).success,
    ).toBe(true);

    expect(
      updateSongItemBody.safeParse({
        coverUrl: "https://cdn.deezer.com/cover.jpg",
        deezerLink: "https://deezer.com/track/123",
      }).success,
    ).toBe(true);

    const invalidCases = [
      { coverUrl: "javascript:alert(1)" },
      { deezerLink: "javascript:alert(1)" },
      { coverUrl: "http://cdn-images.dzcdn.net/cover.jpg" },
      { deezerLink: "http://www.deezer.com/track/98765" },
      { coverUrl: "data:image/png;base64,abc" },
      { deezerLink: "data:text/html,<script>alert(1)</script>" },
      { deezerLink: "https://evil.example.com/track/1" },
      { deezerLink: "https://user:pass@www.deezer.com/track/1" },
      { coverUrl: "https://user:pass@cdn-images.dzcdn.net/cover.jpg" },
    ];

    for (const invalidFields of invalidCases) {
      expect(createSongItemBody.safeParse({ ...validBase, ...invalidFields }).success).toBe(false);
      expect(updateSongItemBody.safeParse(invalidFields).success).toBe(false);
    }
  });
});
