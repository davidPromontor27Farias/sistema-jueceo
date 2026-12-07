import { test, expect } from "@playwright/test";
import { abrirTabEvento, fechaFutura, filaEvento } from "./helpers";
import { NOMBRE_EVENTO_QADIC26 } from "./datos";

// 1.4 — Duplicar evento: clona categorías/paquetes/workshops/precios de
// QADIC26 (ya configurado en 03-configuracion-evento.spec.ts) hacia un
// evento nuevo en BORRADOR. Se deja en BORRADOR a propósito (solo puede
// haber un evento ACTIVO a la vez, y debe seguir siendo QADIC26 para las
// Fases B/C) — no hace falta borrarlo después.
const NOMBRE_DUPLICADO = "QA Duplicado";
const SLUG_DUPLICADO = "QADUP";

// Filas de categoría/paquete/workshop son <div class="rounded-md border
// border-boss-border px-3 py-2"> (ver FilaCategoria/FilaPaquete/FilaWorkshop)
// — una clase más específica que la del wrapper del panel (que usa p-4 en
// vez de px-3 py-2), así no hace falta desambiguar con xpath.
function filasDelPanel(fila: ReturnType<typeof filaEvento>) {
    return fila.locator("div.rounded-md.border.border-boss-border.px-3.py-2");
}

test("duplicar QADIC26 clona categorías/paquetes/workshops hacia un evento nuevo en Borrador", async ({ page }) => {
    await page.goto("/admin/eventos");

    await test.step('clic en "Duplicar" y enviar el formulario', async () => {
        const filaOriginal = filaEvento(page, NOMBRE_EVENTO_QADIC26);
        await filaOriginal.getByRole("button", { name: "Duplicar", exact: true }).click();

        await filaOriginal.getByLabel("Nombre").fill(NOMBRE_DUPLICADO);
        await filaOriginal.getByLabel("Slug").fill(SLUG_DUPLICADO);
        await filaOriginal.getByLabel("Fecha de inicio").fill(fechaFutura(30));
        await filaOriginal.getByLabel("Fecha de fin").fill(fechaFutura(31));
        await filaOriginal.getByRole("button", { name: "Duplicar evento", exact: true }).click();
    });

    await test.step("el clon aparece en Borrador", async () => {
        const filaClon = filaEvento(page, NOMBRE_DUPLICADO);
        await expect(filaClon).toBeVisible();
        await expect(filaClon.getByText("Borrador", { exact: true })).toBeVisible();
        await expect(filaClon.getByText(SLUG_DUPLICADO, { exact: false })).toBeVisible();
    });

    await test.step("mismo número de categorías/paquetes/workshops que el original (4/2/1)", async () => {
        const filaClon = filaEvento(page, NOMBRE_DUPLICADO);

        await abrirTabEvento(page, NOMBRE_DUPLICADO, "Categorías");
        await expect(filasDelPanel(filaClon)).toHaveCount(4);
        for (const nombre of ["BBOYS", "BGIRLS", "OPEN 1v1", "PÚBLICO GENERAL"]) {
            await expect(filaClon.getByText(nombre, { exact: false }).first()).toBeVisible();
        }

        await abrirTabEvento(page, NOMBRE_DUPLICADO, "Paquetes");
        await expect(filasDelPanel(filaClon)).toHaveCount(2);

        await abrirTabEvento(page, NOMBRE_DUPLICADO, "Workshops");
        await expect(filasDelPanel(filaClon)).toHaveCount(1);
    });

    await test.step("el clon NO trae escenarios (no se clonan — tarimas físicas propias de cada venue)", async () => {
        await abrirTabEvento(page, NOMBRE_DUPLICADO, "Escenarios");
        const filaClon = filaEvento(page, NOMBRE_DUPLICADO);
        await expect(filaClon.getByRole("heading", { name: "Nuevo escenario" })).toBeVisible();
        await expect(filaClon.getByText("Escenario Principal")).toHaveCount(0);
    });

    await test.step("QADIC26 sigue siendo el único evento Activo", async () => {
        const respuesta = await page.request.get("http://localhost:4000/api/eventos/activo");
        const data = await respuesta.json();
        expect(data.evento?.slug).toBe("QADIC26");
    });
});
