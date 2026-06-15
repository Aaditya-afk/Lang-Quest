import { test, expect } from "@playwright/test";

test.describe("Arena page", () => {
  test("starts, accepts a correct sentence, and shows confetti", async ({ page }) => {
    await page.goto("/arena");
    await expect(page.getByText("Ready")).toBeVisible();
    await page.getByRole("button", { name: "Go!" }).click();
    await expect(page.getByRole("button", { name: "Go!" })).toBeHidden();

    const input = page.getByTestId("arena-input");
    await input.click();
    await input.fill("she wants water");
    await page.getByTestId("arena-check").click();

    await expect(page.getByTestId("confetti")).toBeVisible();
  });
});
