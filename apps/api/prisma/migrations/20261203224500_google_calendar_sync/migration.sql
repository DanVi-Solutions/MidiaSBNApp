-- AlterTable
ALTER TABLE "credential_schedule" ADD COLUMN "google_calendar_event_id" VARCHAR(255);

-- CreateTable
CREATE TABLE "google_calendar_connection" (
    "id" UUID NOT NULL,
    "credential_id" UUID NOT NULL,
    "google_email" VARCHAR(255),
    "calendar_id" VARCHAR(255) NOT NULL DEFAULT 'primary',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "access_token_encrypted" TEXT,
    "refresh_token_encrypted" TEXT NOT NULL,
    "token_expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "google_calendar_connection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "google_calendar_connection_credential_id_key" ON "google_calendar_connection"("credential_id");

-- AddForeignKey
ALTER TABLE "google_calendar_connection" ADD CONSTRAINT "google_calendar_connection_credential_id_fkey" FOREIGN KEY ("credential_id") REFERENCES "credential"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- EnableRowLevelSecurity
ALTER TABLE "google_calendar_connection" ENABLE ROW LEVEL SECURITY;
