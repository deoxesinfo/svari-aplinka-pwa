/** All browser mutations must use POST and an exact HTTPS Origin.
 * No Referer fallback, no CORS, and no caller-provided identity.
 */
export function sameOriginPost(request: Request): boolean {
  const url = new URL(request.url);
  const site = request.headers.get("sec-fetch-site");
  return request.method === "POST" && url.protocol === "https:" &&
    request.headers.get("origin") === url.origin &&
    (site === null || site === "same-origin");
}

/** URL query parameters are not part of an origin or credentials. */
export function configuredAuthOrigin(request: Request, configured: unknown): boolean {
  const url = new URL(request.url);
  return url.protocol === "https:" && url.origin === configured;
}
