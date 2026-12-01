/** Bounded JSON login input. No authentication or password normalization here. */
export type LoginInput = { email: string; password: string };
const MAX_BODY = 4096;
export async function readLoginInput(request: Request): Promise<LoginInput | null> {
  if (request.method !== "POST" || request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return null;
  const length = request.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_BODY)) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  try {
    const bytes = new Uint8Array(MAX_BODY);
    let used = 0;
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      if (used + part.value.byteLength > MAX_BODY) { await reader.cancel(); return null; }
      bytes.set(part.value, used);
      used += part.value.byteLength;
    }
    const data: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, used)));
    if (!data || typeof data !== "object" || Array.isArray(data) || Object.keys(data).sort().join(",") !== "email,password") return null;
    const { email, password } = data as Record<string, unknown>;
    if (typeof email !== "string" || typeof password !== "string") return null;
    const address = email.trim().toLowerCase();
    if (address.length > 254 || !/^[^\s@\x00-\x1f\x7f]+@[^\s@\x00-\x1f\x7f]+\.[^\s@\x00-\x1f\x7f]+$/.test(address)) return null;
    if (!password.length || new TextEncoder().encode(password).byteLength > 1024) return null;
    return { email: address, password };
  } catch { return null; }
  finally { reader.releaseLock(); }
}
