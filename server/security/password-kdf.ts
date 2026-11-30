import { pbkdf2, randomBytes, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";

/** Candidate only. Do not expose a login/enrollment route before a real
 * Cloudflare Free runtime benchmark and a separate release approval. */
export const PASSWORD_ALGORITHM = "pbkdf2-sha256-600000-v1";
const ITERATIONS = 600_000;
const HEX_32 = /^[a-f0-9]{64}$/;
const validInput = (password: string): boolean => typeof password === "string" &&
  password.length > 0 && Buffer.byteLength(password, "utf8") <= 1024 &&
  !/[\uD800-\uDFFF]/u.test(password);
function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    pbkdf2(password, salt, ITERATIONS, 32, "sha256", (error, key) => {
      if (error) reject(error); else resolve(key);
    });
  });
}
export function validNewPassword(password: string): boolean {
  return validInput(password) && Array.from(password).length >= 15;
}
export async function hashNewPassword(password: string) {
  if (!validNewPassword(password)) throw Error("PASSWORD_POLICY_REJECTED");
  const salt = randomBytes(32);
  const key = await derive(password, salt);
  return { algorithm: PASSWORD_ALGORITHM, hash: salt.toString("hex") + ":" + key.toString("hex") };
}
/** Malformed/unknown records fail closed. Runtime errors propagate so a
 * future handler can return 503, not silently choose a weaker algorithm. */
export async function verifyPassword(password: string, algorithm: unknown, record: unknown): Promise<boolean> {
  if (!validInput(password) || algorithm !== PASSWORD_ALGORITHM || typeof record !== "string") return false;
  const parts = record.split(":");
  const salt = parts[0], expected = parts[1];
  if (parts.length !== 2 || !salt || !expected || !HEX_32.test(salt) || !HEX_32.test(expected)) return false;
  return timingSafeEqual(await derive(password, Buffer.from(salt, "hex")), Buffer.from(expected, "hex"));
}
