import { test, expect } from "@playwright/test";
import { crearEventoDesdeAdmin, fechaFutura, filaEvento, pasarEventoA } from "./helpers";
import { NOMBRE_EVENTO_QADIC26 as NOMBRE_EVENTO, SLUG_QADIC26 as SLUG } from "./datos";

// 1.2 — Checklist de completitud + bloqueo de activación, sobre el evento
// REAL (no esPrueba) que usarán las Fases B y C: QADIC26. Crea el evento
// vacío (sin categorías/paquetes/escenarios) y confirma que el backend
// bloquea la activación con un error claro — 03-configuracion-evento.spec.ts
// continúa desde aquí mismo evento y lo termina de configurar/activar.

test("evento vacío: no se puede activar y el checklist muestra todo en rojo", async ({ page }) => {
    await test.step("crear el evento QADIC26 sin categorías/paquetes/escenarios", async () => {
        await crearEventoDesdeAdmin(page, {
            nombre: NOMBRE_EVENTO,
            slug: SLUG,
            fechaInicio: fechaFutura(20),
            fechaFin: fechaFutura(21),
        });
        await expect(filaEvento(page, NOMBRE_EVENTO).getByText("Borrador", { exact: true })).toBeVisible();
    });

    await test.step("el checklist visual muestra ✗ en Categorías/Paquetes/Escenarios", async () => {
        await page.reload();
        const fila = filaEvento(page, NOMBRE_EVENTO);
        await expect(fila.getByText("✗ Categorías")).toBeVisible();
        await expect(fila.getByText("✗ Paquetes")).toBeVisible();
        await expect(fila.getByText("✗ Escenarios")).toBeVisible();
    });

    await test.step("intentar activarlo falla con un error claro listando qué falta", async () => {
        await pasarEventoA(page, NOMBRE_EVENTO, "Activo");
        const fila = filaEvento(page, NOMBRE_EVENTO);
        const alerta = fila.getByText(/No se puede activar: faltan/);
        await expect(alerta).toBeVisible();
        await expect(alerta).toContainText("categorías");
        await expect(alerta).toContainText("paquetes");
        await expect(alerta).toContainText("escenarios");
        // Sigue en Borrador: el bloqueo fue real, no solo un mensaje cosmético.
        await expect(fila.getByText("Borrador", { exact: true })).toBeVisible();
    });
});
