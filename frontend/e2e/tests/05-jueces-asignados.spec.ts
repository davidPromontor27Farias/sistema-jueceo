import { test, expect } from "@playwright/test";
import { NOMBRE_CATEGORIA_BGIRLS, NOMBRE_ESCENARIO, NOMBRE_EVENTO_QADIC26 } from "./datos";

// 1.5 — Staff y jueces asignados al evento QADIC26 (ya ACTIVO desde
// 03-configuracion-evento.spec.ts).
//
// Las 6 cuentas qa.staffacceso@ / qa.juez1..5@local.test YA existen (se
// crean directo en la base en la Fase 0 de QA, ver
// backend/src/scripts/seedQaFixtures.ts) — dar de alta desde el formulario
// de /admin/usuarios truena con 409 "Ese correo ya tiene una cuenta" (se
// confirma explícitamente abajo). El formulario de EDICIÓN real (FilaAdmin,
// en /admin/usuarios) tampoco expone un selector de evento en el UI, así
// que ligar `eventoId` a QADIC26 se hace aquí llamando directo al PATCH real
// (`/api/admins/:id`, que SÍ acepta `eventoId` aunque el formulario no lo
// muestre) vía `page.request` — la cookie de sesión (host-only, sin puerto
// en su scope) viaja igual que si la pidiera el navegador, así que esto
// ejercita el endpoint real, no un atajo de base de datos. (El equivalente
// por base de datos, por si se necesita fuera de esta suite, vive en
// backend/src/scripts/qaAsignarEventoQADIC26.ts — ver nota ahí.)
const CORREOS_QA_STAFF_JUEZ = [
    "qa.staffacceso@local.test",
    "qa.juez1@local.test",
    "qa.juez2@local.test",
    "qa.juez3@local.test",
    "qa.juez4@local.test",
    "qa.juez5@local.test",
];
const JUECES_QA = ["QA Juez 1", "QA Juez 2", "QA Juez 3", "QA Juez 4", "QA Juez 5"];
const JUECES_ASIGNADOS_BGIRLS = ["QA Juez 1", "QA Juez 2", "QA Juez 3"];
const JUECES_NO_ASIGNADOS_BGIRLS = ["QA Juez 4", "QA Juez 5"];

test.describe.configure({ mode: "serial" });

test("liga las 6 cuentas QA (staff + jueces) al evento QADIC26", async ({ page }) => {
    const resEvento = await page.request.get("http://localhost:4000/api/eventos/activo");
    const { evento } = await resEvento.json();
    expect(evento?.slug).toBe("QADIC26");

    const resAdmins = await page.request.get("http://localhost:4000/api/admins");
    expect(resAdmins.ok()).toBeTruthy();
    const { admins } = await resAdmins.json();

    for (const correo of CORREOS_QA_STAFF_JUEZ) {
        const admin = admins.find((a: { correo: string }) => a.correo === correo);
        expect(admin, `No se encontró la cuenta QA ${correo}`).toBeTruthy();
        const resPatch = await page.request.patch(`http://localhost:4000/api/admins/${admin.id}`, {
            data: { eventoId: evento.id },
        });
        expect(resPatch.ok()).toBeTruthy();
    }
});

test("confirma el 409 de correo duplicado al intentar dar de alta una cuenta QA ya existente", async ({ page }) => {
    await page.goto("/admin/usuarios");
    await expect(page.getByText(`Viendo evento:`)).toBeVisible();
    await expect(page.getByText(NOMBRE_EVENTO_QADIC26)).toBeVisible();

    await page.getByLabel("Nombre").fill("QA Staff Acceso (intento duplicado)");
    await page.getByLabel("Correo").fill("qa.staffacceso@local.test");
    await page.getByLabel("Contraseña").fill("OtraClave2026!");
    await page.getByLabel("Rol").selectOption("STAFF_ACCESO");
    await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();

    await expect(page.getByText("Ese correo ya tiene una cuenta")).toBeVisible();
});

test("asigna el escenario a los 5 jueces QA desde /admin/usuarios", async ({ page }) => {
    await page.goto("/admin/usuarios");

    for (const nombreJuez of JUECES_QA) {
        const filaJuez = page.locator("div.rounded-lg.border.border-boss-border", { hasText: nombreJuez }).first();
        await expect(filaJuez).toBeVisible();
        await filaJuez.locator("select").nth(1).selectOption({ label: NOMBRE_ESCENARIO });
    }

    await page.reload();
    for (const nombreJuez of JUECES_QA) {
        const filaJuez = page.locator("div.rounded-lg.border.border-boss-border", { hasText: nombreJuez }).first();
        await expect(filaJuez.locator("select").nth(1)).toHaveValue(/.+/);
        await expect(filaJuez).toContainText(NOMBRE_ESCENARIO);
    }
});

test("precarga 3 de 5 jueces QA para BGIRLS (los otros 2 quedan sin asignar)", async ({ page }) => {
    await page.goto("/admin/eventos");
    const filaEvento = page
        .locator("div.rounded-lg.border.border-boss-border", { hasText: NOMBRE_EVENTO_QADIC26 })
        .first();
    await filaEvento.getByRole("button", { name: "Jueces", exact: true }).click();

    await filaEvento.getByRole("button", { name: NOMBRE_CATEGORIA_BGIRLS }).click();

    // El checkbox de cada juez vive dentro de un <label> cuyo texto completo
    // es el nombre del juez (ver PanelJueces.tsx) — se ubica así en vez de
    // por rol/nombre accesible para no toparse con los checkboxes de los
    // OTROS jueces que no se van a marcar.
    for (const nombreJuez of JUECES_ASIGNADOS_BGIRLS) {
        await filaEvento.locator("label", { hasText: nombreJuez }).locator('input[type="checkbox"]').check();
    }

    await filaEvento.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(filaEvento.getByText("Guardado", { exact: true })).toBeVisible();

    // Refrescar (cerrar/abrir la categoría) y confirmar que la precarga
    // persistió exactamente como se dejó: 3 marcados, 2 sin marcar.
    await page.reload();
    const filaEvento2 = page
        .locator("div.rounded-lg.border.border-boss-border", { hasText: NOMBRE_EVENTO_QADIC26 })
        .first();
    await filaEvento2.getByRole("button", { name: "Jueces", exact: true }).click();
    await filaEvento2.getByRole("button", { name: NOMBRE_CATEGORIA_BGIRLS }).click();

    await expect(
        filaEvento2.getByText("Solo los jueces marcados ven y cuentan para esta categoría"),
    ).toBeVisible();

    for (const nombreJuez of JUECES_ASIGNADOS_BGIRLS) {
        await expect(filaEvento2.locator("label", { hasText: nombreJuez }).locator('input[type="checkbox"]')).toBeChecked();
    }
    for (const nombreJuez of JUECES_NO_ASIGNADOS_BGIRLS) {
        await expect(filaEvento2.locator("label", { hasText: nombreJuez }).locator('input[type="checkbox"]')).not.toBeChecked();
    }
});

test("PÚBLICO GENERAL nunca aparece en /admin/competencia (regresión ya corregida antes)", async ({ page }) => {
    // Primero, directo contra el endpoint que alimenta /admin/competencia,
    // /admin/jueceo, /pantalla Y /resultados por igual (los 4 llaman a
    // getCategoriasEstado() -> GET /api/competencia/categorias, ver
    // backend/src/routes/competencia.ts): confirma que el filtro
    // server-side (tipoParticipacion: "COMPETIDOR") sigue vivo.
    const respuesta = await page.request.get("http://localhost:4000/api/competencia/categorias");
    expect(respuesta.ok()).toBeTruthy();
    const data = await respuesta.json();
    const nombres = (data.categorias as { nombre: string }[]).map((c) => c.nombre);
    expect(nombres).not.toContain("PÚBLICO GENERAL");
    expect(nombres).toEqual(expect.arrayContaining(["BBOYS", "BGIRLS", "OPEN 1v1"]));

    // Y visualmente en el panel de admin.
    await page.goto("/admin/competencia");
    await expect(page.getByText("BBOYS", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("PÚBLICO GENERAL")).toHaveCount(0);
});
