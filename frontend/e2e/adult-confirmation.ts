import type { Page } from "@playwright/test";
import { ADULT_ACCESS_KEY, ADULT_ACCESS_VALUE } from "../src/lib/adult-access";

/** Ordinary workflow tests start after confirmation; age-access tests do not use this. */
export async function confirmAdultForWorkflow(page: Page) {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: ADULT_ACCESS_KEY, value: ADULT_ACCESS_VALUE,
  });
}
