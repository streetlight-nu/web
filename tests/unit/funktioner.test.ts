import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, test, vi } from "vitest";

import { arPa, hamtaFunktioner, tolkaFunktioner } from "@/lib/funktioner";

describe("funktionsflaggorna i src/data/funktioner.json", () => {
  test("en flagga som saknas, en okänd flagga och ett okänt läge stoppar bygget", () => {
    expect(() => tolkaFunktioner({ historia: "pa", engagera: "pa" })).toThrow(/prenumeration/);
    expect(() => tolkaFunktioner({ historia: "pa", engagera: "pa", nyFunktion: "pa" })).toThrow();
    expect(() => tolkaFunktioner({ historia: "ja", engagera: "pa", prenumeration: "pa", egenPrenumeration: "pa" })).toThrow(/historia måste vara pa, av, ejProduktion/);
  });

  test("påslaget läge visas överallt, avstängt ingenstans och ejProduktion bara utanför produktion", () => {
    expect(arPa("pa", true)).toBe(true);
    expect(arPa("pa", false)).toBe(true);
    expect(arPa("av", true)).toBe(false);
    expect(arPa("av", false)).toBe(false);
    expect(arPa("ejProduktion", true)).toBe(false);
    expect(arPa("ejProduktion", false)).toBe(true);
  });
});

describe("hamtaFunktioner", () => {
  const mapp = mkdtempSync(path.join(tmpdir(), "funktioner-"));
  let antal = 0;

  /** A data file of its own per call: lasDatafil remembers each file for the rest of the process. */
  function skrivFil(innehall: object) {
    const fil = path.join(mapp, `funktioner-${antal++}.json`);
    writeFileSync(fil, JSON.stringify(innehall));
    return fil;
  }

  afterEach(() => vi.unstubAllEnvs());

  test("läser filen som FUNKTIONER_FIL pekar på", () => {
    vi.stubEnv("FUNKTIONER_FIL", skrivFil({ historia: "pa", engagera: "pa", prenumeration: "pa", egenPrenumeration: "pa" }));
    vi.stubEnv("MILJO", "");
    expect(hamtaFunktioner()).toEqual({ historia: true, engagera: true, prenumeration: true, egenPrenumeration: true });
  });

  test("ejProduktion är på utan MILJO och av när MILJO=produktion", () => {
    const fil = skrivFil({ historia: "pa", engagera: "pa", prenumeration: "pa", egenPrenumeration: "pa" });
    vi.stubEnv("FUNKTIONER_FIL", fil);
    vi.stubEnv("MILJO", "");
    expect(hamtaFunktioner()).toEqual({ historia: true, engagera: true, prenumeration: true, egenPrenumeration: true });
    vi.stubEnv("MILJO", "produktion");
    expect(hamtaFunktioner()).toEqual({ historia: true, engagera: true, prenumeration: true, egenPrenumeration: true });
  });

  test("ett annat värde på MILJO räknas inte som produktion", () => {
    vi.stubEnv("FUNKTIONER_FIL", skrivFil({ historia: "ejProduktion", engagera: "ejProduktion", prenumeration: "ejProduktion", egenPrenumeration: "ejProduktion" }));
    vi.stubEnv("MILJO", "test");
    expect(hamtaFunktioner()).toEqual({ historia: true, engagera: true, prenumeration: true, egenPrenumeration: true });
  });

  test("en felaktig fil stoppar bygget", () => {
    vi.stubEnv("FUNKTIONER_FIL", skrivFil({ historia: "pa" }));
    expect(() => hamtaFunktioner()).toThrow(/Funktionsflaggorna är felaktiga/);
  });
});

