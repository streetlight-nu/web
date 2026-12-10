import { expect, test } from "@playwright/test";

import { AVSLUTA_PLATSHALLARE } from "../../src/lib/utskick";

/**
 * Nyheter med e-post (ADR 0007): an inlägg's e-mail version, which the send script fetches, and the pages the Worker
 * sends a visitor to after the form. The filled-in build has the association's own form, and so these pages.
 */
test.use({ baseURL: process.env.E2E_IFYLLD_URL });

test("ett inlägg har en e-postversion med rubrik, ingress, länk till inlägget och en länk för att sluta", async ({ page }) => {
  const svar = await page.goto("nyheter/skolstart-i-addis-abeba/epost.html");
  expect(svar?.status()).toBe(200);
  const html = await svar!.text();
  await expect(page).toHaveTitle("Skolstart i Addis Abeba");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await expect(page.getByRole("heading", { level: 1, name: "Skolstart i Addis Abeba" })).toBeVisible();
  await expect(page.getByText("Rapport från Addis Abeba ·")).toBeVisible();
  const lank = page.getByRole("link", { name: "Läs inlägget på sajten" });
  await expect(lank).toHaveAttribute("href", /^http:\/\/localhost:\d+\/nyheter\/skolstart-i-addis-abeba\/$/);
  expect(html).toContain(`href="${AVSLUTA_PLATSHALLARE}"`);
  // Every address in an e-mail must work from the reader's inbox, so none is relative.
  for (const adress of await page.locator("[href], [src]").evaluateAll((el) =>
    el.map((e) => e.getAttribute("href") ?? e.getAttribute("src") ?? ""),
  )) {
    expect(adress).toMatch(/^(https?:|mailto:|#|\{\{\{)/);
  }
});

test("ingen sida länkar till e-postversionen", async ({ page }) => {
  await page.goto("nyheter/skolstart-i-addis-abeba");
  await expect(page.locator('a[href*="epost.html"]')).toHaveCount(0);
});

for (const [sokvag, rubrik, lank] of [
  ["nyheter-med-epost/bekrafta", "Titta i din e-post.", "Läs inläggen på Nyheter"],
  ["nyheter-med-epost/klart", "Tack, nu är det klart.", "Läs inläggen på Nyheter"],
  ["nyheter-med-epost/gick-inte", "Det där gick inte.", "Till formuläret"],
]) {
  test(`sidan efter formuläret: ${rubrik}`, async ({ page }) => {
    await page.goto(sokvag);
    await expect(page.getByRole("heading", { level: 1, name: rubrik })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
    await page.getByRole("link", { name: lank }).click();
    await expect(page).toHaveURL(/\/nyheter\/?(#nyheter-med-epost)?$/);
  });
}

test("sidorna efter formuläret finns inte när Wix-formuläret används", async ({ request }) => {
  const svar = await request.get(`${process.env.E2E_TOM_URL}nyheter-med-epost/klart`);
  expect(svar.status()).toBe(404);
});
