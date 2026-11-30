-- Troca o prefixo dos códigos de credencial de SBN- para SVS-

ALTER TABLE "credential"
  DROP CONSTRAINT "credential_number_format";

UPDATE "credential"
SET "credential_number" = 'SVS-' || substring("credential_number" from 5)
WHERE "credential_number" LIKE 'SBN-%';

ALTER TABLE "credential"
  ADD CONSTRAINT "credential_number_format"
  CHECK (
    "credential_number" IS NULL
    OR ("role" = 'DEVELOPER' AND "credential_number" ~ '^DEV-[A-HJKMNP-Z2-9]{10}$')
    OR ("role" <> 'DEVELOPER' AND "credential_number" ~ '^SVS-[A-HJKMNP-Z2-9]{10}$')
  );
