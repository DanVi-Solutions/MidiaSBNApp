import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "../../config/env.js";

const OAUTH_STATE_TTL_SECONDS = 10 * 60;
const OAUTH_STATE_PURPOSE = "google-calendar-oauth";
const CIPHER_PREFIX = "v1";

const deriveEncryptionKey = (secret = env.GOOGLE_CALENDAR_TOKEN_SECRET || env.JWT_SECRET) =>
  createHash("sha256").update(String(secret)).digest();

const signHmac = (input) => createHmac("sha256", String(env.JWT_SECRET)).update(input).digest("base64url");

export function encryptSecret(plaintext, secret) {
  const value = String(plaintext ?? "");
  if (!value) return "";

  const key = deriveEncryptionKey(secret);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    CIPHER_PREFIX,
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(":");
}

export function decryptSecret(payload, secret) {
  const parts = String(payload ?? "").split(":");
  if (parts.length !== 4 || parts[0] !== CIPHER_PREFIX) {
    throw new Error("Token criptografado inválido");
  }

  const key = deriveEncryptionKey(secret);
  const iv = Buffer.from(parts[1], "base64url");
  const tag = Buffer.from(parts[2], "base64url");
  const ciphertext = Buffer.from(parts[3], "base64url");

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function signOAuthState({ credentialId, returnTo }) {
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(
    JSON.stringify({
      purpose: OAUTH_STATE_PURPOSE,
      sub: credentialId,
      iat: now,
      exp: now + OAUTH_STATE_TTL_SECONDS,
      ...(returnTo ? { returnTo } : {}),
    }),
  ).toString("base64url");

  return `${body}.${signHmac(body)}`;
}

export async function verifyOAuthState(token) {
  const parts = String(token ?? "").split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error("State OAuth inválido");
  }

  const [body, sig] = parts;
  const expected = signHmac(body);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    throw new Error("State OAuth inválido");
  }

  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  const now = Math.floor(Date.now() / 1000);
  if (
    payload?.purpose !== OAUTH_STATE_PURPOSE ||
    typeof payload.sub !== "string" ||
    typeof payload.exp !== "number" ||
    payload.exp < now
  ) {
    throw new Error("State OAuth inválido ou expirado");
  }

  return {
    credentialId: payload.sub,
    returnTo: typeof payload.returnTo === "string" ? payload.returnTo : "",
  };
}
