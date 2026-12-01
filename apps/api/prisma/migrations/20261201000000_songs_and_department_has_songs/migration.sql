-- AlterTable
ALTER TABLE "department" ADD COLUMN "has_songs" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "schedule_song" (
    "id" UUID NOT NULL,
    "schedule_id" UUID NOT NULL,
    "position" SMALLINT NOT NULL DEFAULT 0,
    "title" VARCHAR(160) NOT NULL,
    "artist" VARCHAR(160) NOT NULL,
    "album" VARCHAR(160),
    "cover_url" VARCHAR(500),
    "deezer_track_id" VARCHAR(40),
    "deezer_link" VARCHAR(500),
    "duration_seconds" INTEGER,
    "musical_key" VARCHAR(20),
    "notes" VARCHAR(255),
    "lyrics" TEXT,
    "lyrics_source" VARCHAR(30),
    "added_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "schedule_song_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "schedule_song_schedule_id_position_idx" ON "schedule_song"("schedule_id", "position");

-- AddForeignKey
ALTER TABLE "schedule_song" ADD CONSTRAINT "schedule_song_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_song" ADD CONSTRAINT "schedule_song_added_by_id_fkey" FOREIGN KEY ("added_by_id") REFERENCES "credential"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- EnableRowLevelSecurity
ALTER TABLE "schedule_song" ENABLE ROW LEVEL SECURITY;

-- Enforce at most one department responsible for worship songs
CREATE UNIQUE INDEX "department_single_has_songs_idx" ON "department" ("has_songs") WHERE "has_songs" = true;
