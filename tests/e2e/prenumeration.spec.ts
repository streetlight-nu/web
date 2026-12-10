import { expect, test, type Page } from "@playwright/test";

import { PRENUMERATION_URL, WIX_HOST } from "../../src/lib/prenumeration";
import { LAYOUT, stubWix } from "./helpers";

// The section is behind the flag `prenumeration`, and the association's own form behind `egenPrenumeration` (ADR 0007).
// The filled-in build has the own form (tests/fixtures/funktioner-ejproduktion.json), the empty build has Wix's
// (tests/fixtures/funktioner-wix.json).
test.use({ baseURL: process.env.E2E_IFYLLD_URL });

test.beforeEach(async ({ page }) => {
  await stubWix(page);
});

/** The section "Följ arbetet i Addis Abeba." at the end of the Nyheter page. */
function sektion(page: Page) {
  return page.locator("#nyheter-med-epost");
}

test.describe("sektionen Få nyheterna med e-post", () => {
  test("ligger sist på Nyheter-sidan med rubrik, ingress och en länk till Nyheter", async ({ page }) => {
    await page.goto("nyheter");
    const sista = await page.locator("main > section").last().getAttribute("id");
    expect(sista).toBe("nyheter-med-epost");

    const s = sektion(page);
    await expect(s.getByRole("heading", { level: 2, name: "Följ arbetet i Addis Abeba." })).toBeVisible();
    await expect(s.getByText("Få föreningens nyheter med e-post.", { exact: false }).first()).toBeVisible();
    expect(await s.innerText()).not.toMatch(/nyhetsbrev/i);
    await s.getByRole("link", { name: "Nyheter" }).click();
    await expect(page).toHaveURL(/\/nyheter\/?#alla-nyheter$/);
  });

  test("har föreningens eget formulär, som skickar till Workern och inte hämtar något från Wix", async ({ page }) => {
    const wix: string[] = [];
    page.on("request", (request) => {
      if (request.url().startsWith(`${WIX_HOST}/`)) wix.push(request.url());
    });
    await page.goto("nyheter");
    const formular = sektion(page).locator("form#prenumeration-formular");
    await expect(formular).toHaveAttribute("method", "post");
    await expect(formular).toHaveAttribute("action", /\/api\/prenumeration$/);
    const epost = formular.getByLabel("Din e-post");
    await expect(epost).toHaveAttribute("type", "email");
    await expect(epost).toHaveAttribute("required");
    const medgivande = formular.getByRole("checkbox", { name: /Ja, jag vill få föreningens nyheter med e-post/ });
    await expect(medgivande).not.toBeChecked();
    await expect(medgivande).toHaveAttribute("required");
    await expect(formular.getByRole("button", { name: "Anmäl mig" })).toBeVisible();
    // The field robots fill in is out of sight, and out of the keyboard's way.
    await expect(formular.locator('input[name="webbplats"]')).not.toBeInViewport();
    await expect(formular.locator('input[name="webbplats"]')).toHaveAttribute("tabindex", "-1");
    await page.waitForLoadState("networkidle");
    expect(wix).toEqual([]);
  });

  test("formuläret skickas inte utan e-post och medgivande", async ({ page }) => {
    await page.goto("nyheter");
    const formular = sektion(page).locator("form#prenumeration-formular");
    await formular.getByLabel("Din e-post").fill("anna@exempel.se");
    await formular.getByRole("button", { name: "Anmäl mig" }).click();
    await expect(page).toHaveURL(/\/nyheter\/?$/);
    expect(await formular.getByRole("checkbox").evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true);
  });

  test("bäddar in föreningens Wix-formulär när det egna är avstängt", async ({ page }) => {
    await page.goto(`${process.env.E2E_TOM_URL}nyheter`);
    const s = sektion(page);
    const ram = s.locator("iframe");
    await expect(ram).toHaveAttribute("src", PRENUMERATION_URL);
    await expect(ram).toHaveAttribute("title", "Få nyheterna med e-post");
    await ram.scrollIntoViewIfNeeded();
    await expect(page.frameLocator("#prenumeration-formular").getByText("Wix-formuläret (stubb)")).toBeVisible();
  });

  test("hämtar bara från Wix, och bara formuläret", async ({ page }) => {
    const anrop: string[] = [];
    page.on("request", (request) => {
      if (request.url().startsWith(`${WIX_HOST}/`)) anrop.push(request.url());
    });
    await page.goto(`${process.env.E2E_TOM_URL}nyheter`);
    await page.locator("#prenumeration-formular").scrollIntoViewIfNeeded();
    await expect.poll(() => anrop).toEqual([PRENUMERATION_URL]);
  });

  test("andra sidor hämtar ingenting från Wix", async ({ page }) => {
    const anrop: string[] = [];
    page.on("request", (request) => {
      if (request.url().startsWith(`${WIX_HOST}/`)) anrop.push(request.url());
    });
    await page.goto("");
    await page.goto("bli-fadder");
    await page.waitForLoadState("networkidle");
    expect(anrop).toEqual([]);
  });

  test("rubriken och formuläret står bredvid varandra på bred skärm och under varandra på mobil", LAYOUT, async ({
    page,
    isMobile,
  }) => {
    await page.goto("nyheter");
    const rubrik = (await sektion(page).getByRole("heading", { level: 2 }).boundingBox())!;
    const ram = (await sektion(page).locator("form").boundingBox())!;
    if (isMobile) expect(ram.y).toBeGreaterThanOrEqual(rubrik.y + rubrik.height);
    else expect(ram.x).toBeGreaterThanOrEqual(rubrik.x + rubrik.width);
  });

  test("länken är minst 44 px hög", LAYOUT, async ({ page }) => {
    await page.goto("nyheter");
    expect((await sektion(page).getByRole("link", { name: "Nyheter" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
});
