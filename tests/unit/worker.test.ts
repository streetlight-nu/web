import { describe, expect, test } from "vitest";
import { hantera, type Miljo } from "../../src/worker/index";

function miljo(): Miljo & { anrop: string[] } {
  const anrop: string[] = [];
  return {
    anrop,
    ASSETS: {
      async fetch(request) {
        anrop.push(new URL(request.url).pathname);
        return new Response("sida", { status: 200 });
      },
    },
  };
}

describe("Workern framför sajten", () => {
  test("/api/halsa svarar ok och cachas inte", async () => {
    const svar = await hantera(new Request("https://www.streetlight.nu/api/halsa"), miljo());
    expect(svar.status).toBe(200);
    expect(await svar.json()).toEqual({ status: "ok" });
    expect(svar.headers.get("cache-control")).toBe("no-store");
  });

  test("en okänd adress under /api/ ger 404 med JSON", async () => {
    const m = miljo();
    const svar = await hantera(new Request("https://www.streetlight.nu/api/okand"), m);
    expect(svar.status).toBe(404);
    expect(await svar.json()).toEqual({ fel: "Finns inte" });
    expect(m.anrop).toEqual([]);
  });

  test("allt annat går till de statiska filerna", async () => {
    const m = miljo();
    const svar = await hantera(new Request("https://www.streetlight.nu/nyheter"), m);
    expect(await svar.text()).toBe("sida");
    expect(m.anrop).toEqual(["/nyheter"]);
  });

  test("en adress som bara liknar /api/ går till de statiska filerna", async () => {
    const m = miljo();
    await hantera(new Request("https://www.streetlight.nu/apiet"), m);
    expect(m.anrop).toEqual(["/apiet"]);
  });
});

describe("Workern och Nyheter med e-post", () => {
  test("formuläret går till prenumerationen, inte till de statiska filerna", async () => {
    const m = miljo();
    const svar = await hantera(
      new Request("https://forhand.example.workers.dev/api/prenumeration", {
        method: "POST",
        body: new URLSearchParams({ epost: "anna@exempel.se", medgivande: "ja" }),
      }),
      m,
    );
    expect(svar.status).toBe(303);
    expect(new URL(svar.headers.get("location")!).pathname).toBe("/nyheter-med-epost/bekrafta/");
    expect(m.anrop).toEqual([]);
  });
});
