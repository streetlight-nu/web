import { expect, test } from "@playwright/test";

/**
 * Bara bygget på master är den riktiga sajten (MILJO=produktion). Förhandsbygget av en pull request ska inte hittas
 * i en sökmotor. Det ifyllda bygget är inte produktion; bygget med flaggorna av är det.
 */
test("ett bygge som inte är produktion säger noindex", async ({ page }) => {
  await page.goto(`${process.env.E2E_IFYLLD_URL}`);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
});

test("produktionsbygget säger inte noindex", async ({ page }) => {
  await page.goto(`${process.env.E2E_AV_URL}`);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
});
