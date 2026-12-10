import { describe, expect, test } from "vitest";

import { AVSLUTA_PLATSHALLARE, amneFranBrev, skickaInlagg, slugFranSokvag, type Utskick } from "@/lib/utskick";

const SAJT = "https://www.streetlight.nu";
const BREV = `<!doctype html><title>Skolstart &amp; nya böcker</title><a href="${AVSLUTA_PLATSHALLARE}">Sluta</a>`;

interface Anrop {
  metod: string;
  url: string;
  kropp?: Record<string, unknown>;
}

/** The published site and Resend, as the test describes them. */
function varld({ publicerad = true, utskick = [[]] as { id: string; name: string }[][] } = {}) {
  const anrop: Anrop[] = [];
  const fetch = (async (url: string, init: RequestInit = {}) => {
    const metod = init.method ?? "GET";
    anrop.push({ metod, url, kropp: init.body ? JSON.parse(String(init.body)) : undefined });
    if (url.startsWith(SAJT)) {
      if (!publicerad) return new Response("", { status: 404 });
      return new Response(url.endsWith("epost.html") ? BREV : "<html></html>");
    }
    if (metod === "GET" && url.includes("/broadcasts")) {
      const efter = new URL(url).searchParams.get("after");
      const i = efter ? utskick.findIndex((sida) => sida.at(-1)?.id === efter) + 1 : 0;
      return Response.json({ object: "list", has_more: i < utskick.length - 1, data: utskick[i] });
    }
    return Response.json({ id: "ny" });
  }) as unknown as typeof globalThis.fetch;
  const utskicket = (prov: boolean): Utskick => ({
    slug: "skolstart",
    prov,
    provmottagare: ["redaktor@exempel.se"],
    sajt: SAJT,
    nyckel: "re_test",
    segment: "segment-1",
    fran: "Streetlight <nyheter@streetlight.nu>",
    svaraTill: "info@exempel.se",
    fetch,
  });
  return { anrop, utskicket };
}

describe("Skicka som e-post", () => {
  test("skickar inlägget till hela segmentet en gång, namngivet efter inlägget", async () => {
    const { anrop, utskicket } = varld();
    expect(await skickaInlagg(utskicket(false))).toContain("Skolstart & nya böcker");
    const skickat = anrop.find((a) => a.metod === "POST")!;
    expect(skickat.url).toBe("https://api.resend.com/broadcasts");
    expect(skickat.kropp).toEqual({
      segment_id: "segment-1",
      name: "inlagg:skolstart",
      from: "Streetlight <nyheter@streetlight.nu>",
      reply_to: "info@exempel.se",
      subject: "Skolstart & nya böcker",
      html: BREV,
      send: true,
    });
  });

  test("ett inlägg som redan är skickat skickas inte igen, även när det står på en senare sida i Resend", async () => {
    const { anrop, utskicket } = varld({
      utskick: [[{ id: "1", name: "inlagg:annat" }], [{ id: "2", name: "inlagg:skolstart" }]],
    });
    await expect(skickaInlagg(utskicket(false))).rejects.toThrow(/redan skickat/);
    expect(anrop.filter((a) => a.metod === "POST")).toEqual([]);
  });

  test("skickar ingenting innan inlägget finns på sajten", async () => {
    const { anrop, utskicket } = varld({ publicerad: false });
    await expect(skickaInlagg(utskicket(false))).rejects.toThrow(/Vänta tills sajten är publicerad/);
    expect(anrop.filter((a) => a.url.startsWith("https://api.resend.com"))).toEqual([]);
  });

  test("ett prov går bara till provmottagarna, kan upprepas och länkar till Nyheter i stället för att avsluta", async () => {
    const { anrop, utskicket } = varld({ utskick: [[{ id: "2", name: "inlagg:skolstart" }]] });
    await skickaInlagg(utskicket(true));
    const prov = anrop.find((a) => a.metod === "POST")!;
    expect(prov.url).toBe("https://api.resend.com/emails");
    expect(prov.kropp!.to).toEqual(["redaktor@exempel.se"]);
    expect(prov.kropp!.subject).toBe("Prov: Skolstart & nya böcker");
    expect(prov.kropp!.html).toContain(`${SAJT}/nyheter/`);
    expect(prov.kropp!.html).not.toContain(AVSLUTA_PLATSHALLARE);
  });
});

test("bara ett inlägg i Nyheter kan skickas", () => {
  expect(slugFranSokvag("src/content/nyheter/skolstart-i-addis-abeba.md")).toBe("skolstart-i-addis-abeba");
  expect(slugFranSokvag("src/content/fragor/hur-betalar-jag.md")).toBeUndefined();
  expect(slugFranSokvag("src/content/nyheter/../../.github/x.md")).toBeUndefined();
  expect(slugFranSokvag("src/content/nyheter/a.md; rm -rf /")).toBeUndefined();
});

test("ämnesraden är dokumentets title", () => {
  expect(amneFranBrev("<title> Tack &amp; &quot;hej&quot; </title>")).toBe('Tack & "hej"');
  expect(() => amneFranBrev("<p>ingen titel</p>")).toThrow();
});
