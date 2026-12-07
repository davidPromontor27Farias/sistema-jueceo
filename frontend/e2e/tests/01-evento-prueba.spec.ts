import { test, expect } from "@playwright/test";
import {
    crearCategoria,
    crearEscenario,
    crearEventoDesdeAdmin,
    crearPaquete,
    fechaFutura,
    fechaNacimientoAdulto,
    filaEvento,
    llenarWizardRegistro,
    pasarEventoA,
} from "./helpers";

// 1.1 — Evento de prueba (esPrueba): verificación aislada y rápida de que un
// registro en un evento esPrueba=true NUNCA toca Stripe — se confirma de
// inmediato (PAGADO) y el QR se muestra sin esperar ningún webhook. Corre
// PRIMERO en la suite (prefijo 01-) a propósito: activa y vuelve a liberar
// el único slot de evento ACTIVO que puede existir, antes de que
// 03-configuracion-evento.spec.ts active QADIC26 para el resto de la suite.
const NOMBRE_EVENTO = "QA Prueba Stripe";
const SLUG = "QAPRUEBA";
const NOMBRE_CATEGORIA = "BBOYS QA PRUEBA";
const NOMBRE_PAQUETE = "Pase Prueba";
const NOMBRE_ESCENARIO = "Escenario Prueba";

test("evento esPrueba: registro público se confirma sin pasar por Stripe", async ({ page, browser }) => {
    await test.step("crear evento esPrueba=true", async () => {
        await crearEventoDesdeAdmin(page, {
            nombre: NOMBRE_EVENTO,
            slug: SLUG,
            fechaInicio: fechaFutura(10),
            fechaFin: fechaFutura(11),
            esPrueba: true,
        });
        await expect(filaEvento(page, NOMBRE_EVENTO).getByText("PRUEBA", { exact: true })).toBeVisible();
    });

    await test.step("agregar lo mínimo para poder activarlo (1 categoría, 1 paquete, 1 escenario)", async () => {
        await crearCategoria(page, NOMBRE_EVENTO, { nombre: NOMBRE_CATEGORIA, tipoParticipacion: "Competidor" });
        await crearPaquete(page, NOMBRE_EVENTO, { nombre: NOMBRE_PAQUETE, precioMXN: "100", tipoParticipacion: "Competidor" });
        await crearEscenario(page, NOMBRE_EVENTO, { nombre: NOMBRE_ESCENARIO });
    });

    await test.step("el checklist de completitud muestra los 3 en verde", async () => {
        // La tarjeta solo refresca su completitud al montar — recargar la
        // página fuerza ese refetch para los 3 renglones que se acaban de crear.
        await page.reload();
        const fila = filaEvento(page, NOMBRE_EVENTO);
        await expect(fila.getByText("✓ Categorías")).toBeVisible();
        await expect(fila.getByText("✓ Paquetes")).toBeVisible();
        await expect(fila.getByText("✓ Escenarios")).toBeVisible();
    });

    await test.step("activar el evento (debe funcionar, ya cumple el checklist)", async () => {
        await pasarEventoA(page, NOMBRE_EVENTO, "Activo");
        await expect(filaEvento(page, NOMBRE_EVENTO).getByText("Activo", { exact: true })).toBeVisible();
    });

    let urlExito = "";
    await test.step("registro público en /registro para esa categoría/paquete", async () => {
        const contextoPublico = await browser.newContext();
        const paginaPublica = await contextoPublico.newPage();
        await paginaPublica.goto("/registro");

        const correo = `qa.prueba.${Date.now()}@local.test`;
        await llenarWizardRegistro(paginaPublica, {
            tipoParticipacion: "COMPETIDOR",
            nombres: "Quintin",
            apellidos: "Alvarado",
            nombreArtistico: "QA Dancer Prueba",
            fechaNacimiento: fechaNacimientoAdulto(),
            sexo: "MASCULINO",
            categoriaNombre: NOMBRE_CATEGORIA,
            ciudad: "Ciudad de México",
            paqueteNombre: NOMBRE_PAQUETE,
            correo,
            telefono: "5512345678",
        });

        // Verificación clave: jamás debe salir hacia checkout.stripe.com — va
        // directo a /registro/exito con un session_id que arranca "test_"
        // (ver backend/src/routes/registrations.ts, rama eventoActivo.esPrueba).
        await paginaPublica.waitForURL(/\/registro\/exito\?session_id=/, { timeout: 15_000 });
        urlExito = paginaPublica.url();
        expect(urlExito).not.toContain("checkout.stripe.com");
        expect(urlExito).toMatch(/session_id=test_/);

        // El QR se muestra de inmediato (el backend ya confirmó PAGADO antes
        // de responder) — sin esperar ningún webhook ni reintentos de polling.
        await expect(paginaPublica.getByText("¡Bienvenido a THE BOSS!")).toBeVisible({ timeout: 10_000 });
        await expect(paginaPublica.getByAltText(/Código QR de acceso/)).toBeVisible();

        await contextoPublico.close();
    });

    await test.step("liberar el slot de evento ACTIVO (pasar a Finalizado)", async () => {
        await page.goto("/admin/eventos");
        await pasarEventoA(page, NOMBRE_EVENTO, "Finalizado");
        await expect(filaEvento(page, NOMBRE_EVENTO).getByText("Finalizado", { exact: true })).toBeVisible();
    });
});
