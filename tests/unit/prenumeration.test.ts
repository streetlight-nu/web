import { describe, expect, test } from "vitest";

import { ANMALD_SIDA, BEKRAFTAD_SIDA, FEL_SIDA, LANKENS_GILTIGHET_DAGAR } from "@/lib/nyheter-med-epost";
import { hanteraPrenumeration, lasSignerad, signera, type PrenumerationsMiljo } from "../../src/worker/prenumeration";

const SKARP = "https://www.streetlight.nu";
const HEMLIGHET = "en-hemlighet-for-testerna";
const NU = Date.UTC(2026, 11, 10, 12);
const DAG = 24 * 60 * 60 * 1000;

interface Anrop {
  metod: string;
  sokvag: string;
  kropp?: Record<string, unknown>;
}

/** A stand-in for Resend that records every call and answers with the status the test asks for. */
function resend(svar: (anrop: Anrop) => number = () => 200) {
  const anrop: Anrop[] = [];
  const fetch = (async (url: string, init: RequestInit) => {
    const a: Anrop = {
      metod: init.method ?? "GET",
      sokvag: new URL(url).pathname,
      kropp: init.body ? JSON.parse(String(init.body)) : undefined,
    };
    anrop.push(a);
    return new Response("{}", { status: svar(a) });
  }) as unknown as typeof globalThis.fetch;
  const miljo: PrenumerationsMiljo = {
    RESEND_API_KEY: "re_test",
    RESEND_SEGMENT_ID: "segment-1",
    PRENUMERATION_HEMLIGHET: HEMLIGHET,
    RESEND_FETCH: fetch,
  };
  return { anrop, miljo };
}

function anmalan(falt: Record<string, string>, vard = SKARP) {
  return new Request(`${vard}/api/prenumeration`, { method: "POST", body: new URLSearchParams(falt) });
}

function plats(svar: Response | undefined) {
  expect(svar?.status).toBe(303);
  return new URL(svar!.headers.get("location")!).pathname;
}

describe("länken i bekräftelsemejlet", () => {
  test("läses tillbaka med adressen och tiden", async () => {
    const varde = await signera({ epost: "anna@exempel.se", tid: NU }, HEMLIGHET);
    expect(await lasSignerad(varde, HEMLIGHET, NU + DAG)).toEqual({ epost: "anna@exempel.se", tid: NU });
  });

  test("gäller inte med en annan nyckel, ändrad adress eller när den är för gammal", async () => {
    const varde = await signera({ epost: "anna@exempel.se", tid: NU }, HEMLIGHET);
    expect(await lasSignerad(varde, "en-annan-nyckel", NU)).toBeUndefined();
    const [, signatur] = varde.split(".");
    const annan = btoa(JSON.stringify({ e: "eva@exempel.se", t: NU })).replace(/=+$/, "");
    expect(await lasSignerad(`${annan}.${signatur}`, HEMLIGHET, NU)).toBeUndefined();
    expect(await lasSignerad(varde, HEMLIGHET, NU + (LANKENS_GILTIGHET_DAGAR + 1) * DAG)).toBeUndefined();
    expect(await lasSignerad("trasig", HEMLIGHET, NU)).toBeUndefined();
  });
});

describe("formuläret Få nyheterna med e-post", () => {
  test("skickar ett bekräftelsemejl med länken och sparar ingenting", async () => {
    const { anrop, miljo } = resend();
    const svar = await hanteraPrenumeration(anmalan({ epost: " Anna@Exempel.se ", medgivande: "ja" }), miljo, NU);
    expect(plats(svar)).toBe(ANMALD_SIDA);
    expect(anrop.map((a) => `${a.metod} ${a.sokvag}`)).toEqual(["POST /emails"]);
    expect(anrop[0].kropp!.to).toEqual(["anna@exempel.se"]);
    const lank = String(anrop[0].kropp!.html).match(/href="([^"]*api\/prenumeration\/bekrafta[^"]*)"/)![1];
    const t = new URL(lank.replaceAll("&amp;", "&")).searchParams.get("t")!;
    expect(await lasSignerad(t, HEMLIGHET, NU)).toEqual({ epost: "anna@exempel.se", tid: NU });
    expect(String(anrop[0].kropp!.text)).toContain(lank.replaceAll("&amp;", "&"));
  });

  test("utan medgivande eller med en felaktig adress skickas ingenting", async () => {
    const { anrop, miljo } = resend();
    expect(plats(await hanteraPrenumeration(anmalan({ epost: "anna@exempel.se" }), miljo, NU))).toBe(FEL_SIDA);
    expect(plats(await hanteraPrenumeration(anmalan({ epost: "inte-en-adress", medgivande: "ja" }), miljo, NU))).toBe(
      FEL_SIDA,
    );
    expect(anrop).toEqual([]);
  });

  test("en robot som fyller i det dolda fältet får samma svar men inget mejl", async () => {
    const { anrop, miljo } = resend();
    const svar = await hanteraPrenumeration(
      anmalan({ epost: "anna@exempel.se", medgivande: "ja", webbplats: "https://spam.example" }),
      miljo,
      NU,
    );
    expect(plats(svar)).toBe(ANMALD_SIDA);
    expect(anrop).toEqual([]);
  });

  test("utanför www.streetlight.nu (förhandsversioner, wrangler dev) anropas inte Resend", async () => {
    const { anrop, miljo } = resend();
    const forhand = "https://abc123-streetlight-web.example.workers.dev";
    const svar = await hanteraPrenumeration(anmalan({ epost: "anna@exempel.se", medgivande: "ja" }, forhand), miljo, NU);
    expect(plats(svar)).toBe(ANMALD_SIDA);
    expect(anrop).toEqual([]);
  });

  test("saknas nyckeln eller svarar Resend med fel får besökaren försöka igen", async () => {
    const utanNyckel = resend();
    delete utanNyckel.miljo.RESEND_API_KEY;
    const falt = { epost: "anna@exempel.se", medgivande: "ja" };
    expect(plats(await hanteraPrenumeration(anmalan(falt), utanNyckel.miljo, NU))).toBe(FEL_SIDA);
    const nere = resend(() => 500);
    expect(plats(await hanteraPrenumeration(anmalan(falt), nere.miljo, NU))).toBe(FEL_SIDA);
  });

  test("tar bara emot POST", async () => {
    const { miljo } = resend();
    const svar = await hanteraPrenumeration(new Request(`${SKARP}/api/prenumeration`), miljo, NU);
    expect(svar?.status).toBe(405);
  });
});

describe("länken i bekräftelsemejlet öppnas", () => {
  async function bekrafta(miljo: PrenumerationsMiljo, nu = NU, method = "GET", tid = NU) {
    const t = await signera({ epost: "anna@exempel.se", tid }, HEMLIGHET);
    return hanteraPrenumeration(new Request(`${SKARP}/api/prenumeration/bekrafta?t=${t}`, { method }), miljo, nu);
  }

  test("sparar adressen som prenumerant i segmentet", async () => {
    const { anrop, miljo } = resend();
    expect(plats(await bekrafta(miljo))).toBe(BEKRAFTAD_SIDA);
    expect(anrop).toEqual([
      {
        metod: "POST",
        sokvag: "/contacts",
        kropp: { email: "anna@exempel.se", unsubscribed: false, segments: [{ id: "segment-1" }] },
      },
    ]);
  });

  test("en adress som Resend redan har prenumererar igen och läggs i segmentet", async () => {
    const { anrop, miljo } = resend((a) => (a.metod === "POST" && a.sokvag === "/contacts" ? 409 : 200));
    expect(plats(await bekrafta(miljo))).toBe(BEKRAFTAD_SIDA);
    expect(anrop.map((a) => `${a.metod} ${a.sokvag}`)).toEqual([
      "POST /contacts",
      "PATCH /contacts/anna%40exempel.se",
      "POST /contacts/anna%40exempel.se/segments/segment-1",
    ]);
    expect(anrop[1].kropp).toEqual({ unsubscribed: false });
  });

  test("en för gammal eller trasig länk sparar ingenting", async () => {
    const { anrop, miljo } = resend();
    expect(plats(await bekrafta(miljo, NU + (LANKENS_GILTIGHET_DAGAR + 1) * DAG))).toBe(FEL_SIDA);
    const trasig = await hanteraPrenumeration(new Request(`${SKARP}/api/prenumeration/bekrafta?t=x.y`), miljo, NU);
    expect(plats(trasig)).toBe(FEL_SIDA);
    expect(anrop).toEqual([]);
  });

  test("ett program som bara kontrollerar länken (HEAD) sparar ingenting", async () => {
    const { anrop, miljo } = resend();
    expect(plats(await bekrafta(miljo, NU, "HEAD"))).toBe(BEKRAFTAD_SIDA);
    expect(anrop).toEqual([]);
  });
});
