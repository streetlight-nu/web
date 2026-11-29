import { expect, test } from "@playwright/test";

/**
 * Workern framför sajten (src/worker, ADR 0006), körd av wrangler dev över bygget i dist/: samma Static Assets,
 * public/_headers och not_found_handling som i produktion. /api/* går till Workern, allt annat till filerna.
 */
test.use({ baseURL: process.env.E2E_WORKER_URL });

test("/api/halsa svarar ok", async ({ request }) => {
  const svar = await request.get("api/halsa");
  expect(svar.status()).toBe(200);
  expect(await svar.json()).toEqual({ status: "ok" });
});

test("en okänd adress under /api/ ger 404 med JSON", async ({ request }) => {
  const svar = await request.get("api/okand");
  expect(svar.status()).toBe(404);
  expect(await svar.json()).toEqual({ fel: "Finns inte" });
});

test("en sida som inte finns ger 404", async ({ request }) => {
  const svar = await request.get("finns-inte");
  expect(svar.status()).toBe(404);
});

test("sidorna ges av de statiska filerna med rubrikerna i public/_headers", async ({ page }) => {
  const svar = await page.goto("");
  expect(svar?.status()).toBe(200);
  expect(svar?.headers()["x-content-type-options"]).toBe("nosniff");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("filerna i /_astro/ cachas länge, eftersom namnet ändras när innehållet ändras", async ({ page, request }) => {
  await page.goto("");
  const href = await page.locator('link[rel="stylesheet"][href*="/_astro/"]').first().getAttribute("href");
  expect(href).toBeTruthy();
  const svar = await request.get(href!);
  expect(svar.status()).toBe(200);
  expect(svar.headers()["cache-control"]).toContain("immutable");
});
