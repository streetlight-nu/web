/**
 * The Worker in front of the static site (ADR 0006). wrangler.jsonc makes it run first only for /api/*; everything
 * else is served from the static assets without running any code.
 */

import { hanteraPrenumeration, type PrenumerationsMiljo } from "./prenumeration";

/** What the Worker needs from its environment. Secrets are Worker secrets (`wrangler secret put`), never in the repo. */
export interface Miljo extends PrenumerationsMiljo {
  /** The static site in dist/. */
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export async function hantera(request: Request, miljo: Miljo): Promise<Response> {
  const { pathname } = new URL(request.url);

  if (pathname === "/api/halsa") {
    return Response.json({ status: "ok" }, { headers: { "cache-control": "no-store" } });
  }
  const prenumeration = await hanteraPrenumeration(request, miljo);
  if (prenumeration) return prenumeration;
  if (pathname.startsWith("/api/")) {
    return Response.json({ fel: "Finns inte" }, { status: 404, headers: { "cache-control": "no-store" } });
  }
  return miljo.ASSETS.fetch(request);
}

export default { fetch: hantera };
