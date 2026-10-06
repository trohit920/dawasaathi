/**
 * @file Safety wording on S4: only the primary confirm button may use words that mean
 * confirm, correct, right, OK or yes. Every other button or link (including the
 * per-ingredient edit action) must not, in every locale, in view and edit modes.
 */
import { expect, test } from "@playwright/test";

/** Words meaning confirm / correct / right / OK / yes, per locale (case-insensitive). */
const DENY: Readonly<Record<string, readonly string[]>> = {
  en: ["confirm", "correct", "right", "ok", "okay", "yes", "matches"],
  hi: ["सही", "ठीक", "पुष्टि", "हाँ", "मेल"],
  mr: ["बरोबर", "ठीक", "खात्री", "होय", "जुळ"],
  ta: ["சரி", "உறுதி", "ஆம்", "பொருந்து"],
  bn: ["ঠিক", "সঠিক", "নিশ্চিত", "হ্যাঁ", "মেলে"],
  te: ["సరి", "నిర్ధారి", "అవును"],
  kn: ["ಸರಿ", "ಖಚಿತ", "ಹೌದು", "ಹೊಂದು"],
  ml: ["ശരി", "ഉറപ്പ", "അതെ", "യോജി"],
  gu: ["સાચું", "બરાબર", "પુષ્ટિ", "હા,", "મેળ"],
};

/** Visible texts of every button and link except the primary confirm button. */
async function otherControlTexts(page: import("@playwright/test").Page): Promise<string[]> {
  return page.locator("button:not([data-testid=confirm-button]), a").evaluateAll((els) =>
    els.filter((el) => (el as HTMLElement).offsetParent !== null).map((el) => el.textContent.trim().toLowerCase()));
}

for (const [locale, words] of Object.entries(DENY)) {
  test(`S4 ${locale}: no control except the confirm button uses confirm/correct words (view, edit and flagged states)`, async ({ page }) => {
    await page.goto(`/${locale}/confirm?demo=07`);
    await page.getByTestId("confirm-button").waitFor();
    const check = async (): Promise<void> => {
      const offenders = (await otherControlTexts(page)).filter((text) => words.some((w) => new RegExp(`(^|[^\\p{L}])${w}`, "iu").test(text)));
      expect(offenders).toEqual([]);
    };
    await check();
    await page.locator("li button").first().click();
    await page.getByTestId("editor-0").waitFor();
    await check();
    // Flagged state: an unusual salt strength (999) shows the eq.-to check, in the editor and on the row.
    await page.locator("#c0-value").fill("999");
    await page.getByTestId("eq-unchecked").waitFor();
    await check();
    await page.getByTestId("editor-done").click();
    await page.getByTestId("eq-unchecked").waitFor();
    await check();
  });
}

test("S4 en: the per-ingredient action reads Edit", async ({ page }) => {
  await page.goto("/en/confirm?demo=07");
  await expect(page.getByRole("button", { name: "Edit", exact: true })).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Correct" })).toHaveCount(0);
});
