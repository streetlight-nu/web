/**
 * Prenumeration with double confirmation (ADR 0007).
 *
 * 1. The form on Nyheter posts to ANMALAN_SOKVAG. The Worker checks the address and the Medgivande and e-mails a link.
 *    Nothing is stored: the link itself carries the address, the time and a signature (HMAC-SHA256 with the Worker
 *    secret PRENUMERATION_HEMLIGHET), so only the Worker can have made it.
 * 2. The link goes to BEKRAFTA_SOKVAG. Only then is the address handed to Resend as a subscribed contact.
 *
 * Every answer is a redirect to a static page, so the form works without JavaScript, and the answer is the same
 * whether or not the address was already subscribed.
 *
 * Only on www.streetlight.nu does the Worker call Resend. A preview version shares the Worker's secrets (ADR 0006),
 * so elsewhere (previews, workers.dev, wrangler dev) it goes through the same steps without sending or saving
 * anything: a dry run.
 */
import { bekraftelsebrev } from "../lib/epostmall";
import {
  ANMALAN_SOKVAG,
  ANMALD_SIDA,
  arEpost,
  AVSANDARE,
  BEKRAFTA_SOKVAG,
  BEKRAFTAD_SIDA,
  FALT,
  FEL_SIDA,
  LANKENS_GILTIGHET_DAGAR,
  SAJTENS_ADRESS,
} from "../lib/nyheter-med-epost";
import { prenumerera, skickaEpost, type ResendKonto } from "./resend";

/** The Worker secrets this needs. Set with `wrangler secret put`. */
export interface PrenumerationsMiljo {
  RESEND_API_KEY?: string;
  RESEND_SEGMENT_ID?: string;
  PRENUMERATION_HEMLIGHET?: string;
  /** Stands in for Resend in the tests. */
  RESEND_FETCH?: typeof fetch;
}

const DAG_MS = 24 * 60 * 60 * 1000;

/** Whether this request is to the production site, the only place Resend is called. */
export function arSkarpVard(url: URL): boolean {
  return url.hostname === new URL(SAJTENS_ADRESS).hostname;
}

function tillbaka(url: URL, sida: string): Response {
  return new Response(null, { status: 303, headers: { location: new URL(sida, url).href, "cache-control": "no-store" } });
}

const kodare = new TextEncoder();

function base64url(bytes: Uint8Array): string {
  let binar = "";
  for (const b of bytes) binar += String.fromCharCode(b);
  return btoa(binar).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function franBase64url(text: string): Uint8Array<ArrayBuffer> {
  const binar = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binar, (c) => c.charCodeAt(0));
}

async function nyckel(hemlighet: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", kodare.encode(hemlighet), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

/** What the link in the confirmation e-mail carries: the address and when the form was sent (ms since 1970). */
export interface Anmalan {
  epost: string;
  tid: number;
}

/** Makes the signed value for the link: `<data>.<signature>`, both base64url. */
export async function signera(anmalan: Anmalan, hemlighet: string): Promise<string> {
  const data = base64url(kodare.encode(JSON.stringify({ e: anmalan.epost, t: anmalan.tid })));
  const signatur = await crypto.subtle.sign("HMAC", await nyckel(hemlighet), kodare.encode(data));
  return `${data}.${base64url(new Uint8Array(signatur))}`;
}

/** Reads a signed value back. Undefined if it is malformed, signed with another key or older than the link works. */
export async function lasSignerad(varde: string, hemlighet: string, nu: number): Promise<Anmalan | undefined> {
  const [data, signatur, ...rest] = varde.split(".");
  if (!data || !signatur || rest.length > 0) return undefined;
  try {
    const giltig = await crypto.subtle.verify(
      "HMAC",
      await nyckel(hemlighet),
      franBase64url(signatur),
      kodare.encode(data),
    );
    if (!giltig) return undefined;
    const { e, t } = JSON.parse(new TextDecoder().decode(franBase64url(data))) as { e: unknown; t: unknown };
    if (typeof e !== "string" || !arEpost(e) || typeof t !== "number") return undefined;
    if (t > nu || nu - t > LANKENS_GILTIGHET_DAGAR * DAG_MS) return undefined;
    return { epost: e, tid: t };
  } catch {
    return undefined;
  }
}

function konto(miljo: PrenumerationsMiljo): ResendKonto | undefined {
  if (!miljo.RESEND_API_KEY || !miljo.RESEND_SEGMENT_ID) return undefined;
  return { nyckel: miljo.RESEND_API_KEY, segment: miljo.RESEND_SEGMENT_ID, fetch: miljo.RESEND_FETCH };
}

/** Handles ANMALAN_SOKVAG and BEKRAFTA_SOKVAG, or returns undefined for any other path. */
export async function hanteraPrenumeration(
  request: Request,
  miljo: PrenumerationsMiljo,
  nu: number = Date.now(),
): Promise<Response | undefined> {
  const url = new URL(request.url);
  if (url.pathname === ANMALAN_SOKVAG) return anmal(request, url, miljo, nu);
  if (url.pathname === BEKRAFTA_SOKVAG) return bekrafta(request, url, miljo, nu);
  return undefined;
}

async function anmal(request: Request, url: URL, miljo: PrenumerationsMiljo, nu: number): Promise<Response> {
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });

  let formular: FormData;
  try {
    formular = await request.formData();
  } catch {
    return tillbaka(url, FEL_SIDA);
  }
  const epost = String(formular.get(FALT.epost) ?? "").trim().toLowerCase();
  const medgivande = formular.get(FALT.medgivande) === "ja";
  const falla = String(formular.get(FALT.falla) ?? "");

  if (!arEpost(epost) || !medgivande) return tillbaka(url, FEL_SIDA);
  // A robot filled in the field people never see. It gets the same answer as a person, and no e-mail is sent.
  if (falla !== "") return tillbaka(url, ANMALD_SIDA);

  const skarp = arSkarpVard(url);
  const hemlighet = miljo.PRENUMERATION_HEMLIGHET;
  const resend = konto(miljo);
  if (!skarp) return tillbaka(url, ANMALD_SIDA);
  if (!hemlighet || !resend) {
    console.error("Prenumeration: PRENUMERATION_HEMLIGHET, RESEND_API_KEY eller RESEND_SEGMENT_ID saknas");
    return tillbaka(url, FEL_SIDA);
  }

  const lank = new URL(BEKRAFTA_SOKVAG, url);
  lank.searchParams.set("t", await signera({ epost, tid: nu }, hemlighet));
  try {
    await skickaEpost(resend, {
      fran: AVSANDARE,
      till: epost,
      ...bekraftelsebrev({ lank: lank.href, dagar: LANKENS_GILTIGHET_DAGAR }),
    });
  } catch (fel) {
    console.error("Prenumeration: bekräftelsen kunde inte skickas", fel);
    return tillbaka(url, FEL_SIDA);
  }
  return tillbaka(url, ANMALD_SIDA);
}

async function bekrafta(request: Request, url: URL, miljo: PrenumerationsMiljo, nu: number): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { allow: "GET" } });
  }
  const hemlighet = miljo.PRENUMERATION_HEMLIGHET;
  const varde = url.searchParams.get("t") ?? "";
  if (!arSkarpVard(url)) {
    // A dry run has no secret to check against unless one is set; a link made here is checked like a real one.
    if (hemlighet && !(await lasSignerad(varde, hemlighet, nu))) return tillbaka(url, FEL_SIDA);
    return tillbaka(url, BEKRAFTAD_SIDA);
  }

  const resend = konto(miljo);
  if (!hemlighet || !resend) {
    console.error("Prenumeration: PRENUMERATION_HEMLIGHET, RESEND_API_KEY eller RESEND_SEGMENT_ID saknas");
    return tillbaka(url, FEL_SIDA);
  }
  const anmalan = await lasSignerad(varde, hemlighet, nu);
  if (!anmalan) return tillbaka(url, FEL_SIDA);
  // Some mail programs open links to check them (HEAD or GET). Only a GET subscribes; a repeated GET does no harm.
  if (request.method === "HEAD") return tillbaka(url, BEKRAFTAD_SIDA);
  try {
    await prenumerera(resend, anmalan.epost);
  } catch (fel) {
    console.error("Prenumeration: kontakten kunde inte sparas i Resend", fel);
    return tillbaka(url, FEL_SIDA);
  }
  return tillbaka(url, BEKRAFTAD_SIDA);
}
