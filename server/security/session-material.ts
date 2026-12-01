/** Opaque 256-bit session material; persistence and authentication are separate. */
const SESSION_SECONDS = 12 * 60 * 60;
export async function newSessionMaterial(now = Date.now()) {
  if (!Number.isSafeInteger(now) || now < 0 || !Number.isSafeInteger(now + SESSION_SECONDS * 1000)) throw Error("INVALID_SESSION_CLOCK");
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
  return {
    id: crypto.randomUUID(),
    token,
    tokenHash: Array.from(hash, b => b.toString(16).padStart(2, "0")).join(""),
    expiresAt: new Date(now + SESSION_SECONDS * 1000).toISOString(),
  };
}
/** Caller must only set this cookie after a successful D1 session insertion. */
export function sessionCookie(token: string): string {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw Error("INVALID_SESSION_TOKEN");
  return `__Host-sa_session=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}`;
}
