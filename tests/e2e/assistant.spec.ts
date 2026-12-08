import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { initialState, transition } from "../../src/features/prototype/model";
import { STORAGE_KEY } from "../../src/features/prototype/storage";

for (const width of [1280, 390]) {
  test(`assistant rules, scoped queue, reply and persistence at ${width}px`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const s = transition(initialState(), { type: "select_person", id: "employer-brightlabs" });
    const job = s.jobs[0];
    await page.addInitScript(
      ({ key, value }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, value);
      },
      { key: STORAGE_KEY, value: JSON.stringify(s) },
    );
    await page.setViewportSize({ width, height: 950 });
    await page.goto(`/#/app/oferty/${job.id}`);
    await page
      .getByLabel("Wymagany zakres doświadczenia")
      .fill("Własna odpowiedzialność za pilotaż i ocenę wyników.");
    await page
      .getByLabel("Zatwierdzone warunki do przekazania")
      .fill("Warunki zatwierdzone w ofercie demonstracyjnej.");
    await page.getByLabel("Dostępne terminy firmy").fill("Wtorek 10:00 — termin demonstracyjny.");
    await page.getByRole("checkbox", { name: /^Pozwalam zapraszać/ }).check();
    await page.getByRole("button", { name: "Zatwierdź zasady asystenta", exact: true }).click();
    await page.getByRole("button", { name: "Dodaj przykładowe kontakty", exact: true }).click();
    await page.getByRole("link", { name: "Otwórz kolejkę tej oferty", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Jan Lis", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Marta Nowak", exact: true })).toHaveCount(0);
    await expect(
      page.getByText("1 sprawa po ustalonym terminie firmy.", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Symuluj upływ 24 godzin", exact: true }).click();
    await expect(
      page.getByText("2 sprawy po ustalonym terminie firmy.", { exact: true }),
    ).toBeVisible();
    await page.getByRole("textbox", { name: "Osoba, oferta lub powód blokady" }).fill("Jan");
    await page.getByRole("button", { name: "Szukaj", exact: true }).click();
    const queueURL = page.url();
    await page.getByRole("link", { name: "Podejmij decyzję", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "3. Kandydat odpowiedział", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Zatwierdź odpowiedź i oddaj kontakt", exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole("heading", { name: "1. Zadanie i zasady dla tego kontaktu", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "4. Dlaczego sprawa trafiła do firmy?", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Jan opisuje pomoc przy promptach", { exact: false }),
    ).toBeVisible();
    await page
      .getByLabel("Odpowiedź firmy do przekazania przez asystenta")
      .fill("Proszę doprecyzować własną odpowiedzialność za ocenę rezultatów.");
    await page
      .getByRole("button", { name: "Zatwierdź odpowiedź i oddaj kontakt", exact: true })
      .click();
    await expect(page).toHaveURL(queueURL);
    await expect(
      page.getByRole("heading", { name: "Brak spraw w tym widoku", exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("textbox", { name: "Osoba, oferta lub powód blokady" }),
    ).toHaveValue("Jan");
    await page.getByRole("button", { name: "Czekamy na kandydata", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Jan Lis", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({ path: `artifacts/assistant-queue-${width}.png`, fullPage: true });
    expect(errors).toEqual([]);
  });
}
