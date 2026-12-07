import { test, expect } from "@playwright/test";
import {
    abrirTabEvento,
    crearCategoria,
    crearEscenario,
    crearPaquete,
    crearWorkshop,
    desactivarPreseleccion,
    filaEvento,
    pasarEventoA,
} from "./helpers";
import {
    NOMBRE_CATEGORIA_BBOYS,
    NOMBRE_CATEGORIA_BGIRLS,
    NOMBRE_CATEGORIA_OPEN,
    NOMBRE_CATEGORIA_PUBLICO,
    NOMBRE_ESCENARIO,
    NOMBRE_EVENTO_QADIC26 as NOMBRE_EVENTO,
    NOMBRE_PAQUETE_COMPETIDOR,
    NOMBRE_PAQUETE_PUBLICO,
    NOMBRE_WORKSHOP,
} from "./datos";

// 1.3 — Termina de configurar QADIC26 (creado vacío en 02-completitud.spec.ts)
// con las categorías/paquetes/workshops/escenario que necesitan las Fases B
// y C, y confirma que el checklist ahora deja activar el evento sin error.
//
// Categorías (ver tarea):
//  - BBOYS           COMPETIDOR, usaPreseleccion=true (default), sin restricción edad/sexo.
//  - BGIRLS          COMPETIDOR, usaPreseleccion=true, permiteAnticipo=true.
//  - OPEN 1v1        COMPETIDOR, usaPreseleccion=false (bracket directo, sin Preselección).
//  - PÚBLICO GENERAL tipoParticipacion=PUBLICO (no debe competir ni aparecer en Competencia/Jueceo/Pantalla/Resultados).

test("configurar QADIC26 por completo y activarlo sin error", async ({ page }) => {
    await page.goto("/admin/eventos");

    await test.step("categorías", async () => {
        await crearCategoria(page, NOMBRE_EVENTO, { nombre: NOMBRE_CATEGORIA_BBOYS, tipoParticipacion: "Competidor" });
        await crearCategoria(page, NOMBRE_EVENTO, {
            nombre: NOMBRE_CATEGORIA_BGIRLS,
            tipoParticipacion: "Competidor",
            permiteAnticipo: true,
        });
        await crearCategoria(page, NOMBRE_EVENTO, { nombre: NOMBRE_CATEGORIA_OPEN, tipoParticipacion: "Competidor" });
        await crearCategoria(page, NOMBRE_EVENTO, { nombre: NOMBRE_CATEGORIA_PUBLICO, tipoParticipacion: "Público" });

        // usaPreseleccion no se puede fijar al crear — se desmarca después
        // ("Compite" en la fila, ver nota en helpers.ts).
        await desactivarPreseleccion(page, NOMBRE_EVENTO, NOMBRE_CATEGORIA_OPEN);
    });

    await test.step("paquetes", async () => {
        await crearPaquete(page, NOMBRE_EVENTO, {
            nombre: NOMBRE_PAQUETE_COMPETIDOR,
            descripcion: "Pase de competidor QA",
            precioMXN: "800",
            tipoParticipacion: "Competidor",
        });
        await crearPaquete(page, NOMBRE_EVENTO, {
            nombre: NOMBRE_PAQUETE_PUBLICO,
            descripcion: "Acceso de público QA",
            precioMXN: "300",
            tipoParticipacion: "Público",
        });
    });

    await test.step("workshops", async () => {
        await crearWorkshop(page, NOMBRE_EVENTO, {
            tipo: "Breaking",
            numero: "1",
            nombre: NOMBRE_WORKSHOP,
            instructor: "DJ QA",
            precioMXN: "250",
        });
    });

    await test.step("escenario", async () => {
        await crearEscenario(page, NOMBRE_EVENTO, { nombre: NOMBRE_ESCENARIO });
    });

    await test.step("tab Precios carga sin error (se deja sin preventa, no es crítico)", async () => {
        await abrirTabEvento(page, NOMBRE_EVENTO, "Precios");
        await expect(filaEvento(page, NOMBRE_EVENTO).getByText("Precios y preventa")).toBeVisible();
    });

    await test.step("el checklist ahora muestra ✓ en los 3", async () => {
        await page.reload();
        const fila = filaEvento(page, NOMBRE_EVENTO);
        await expect(fila.getByText("✓ Categorías")).toBeVisible();
        await expect(fila.getByText("✓ Paquetes")).toBeVisible();
        await expect(fila.getByText("✓ Escenarios")).toBeVisible();
    });

    await test.step("activar QADIC26 (debe funcionar sin error esta vez)", async () => {
        await pasarEventoA(page, NOMBRE_EVENTO, "Activo");
        await expect(filaEvento(page, NOMBRE_EVENTO).getByText("Activo", { exact: true })).toBeVisible();
    });

    await test.step("confirmar vía el catálogo público (sin sesión) lo que quedó activo", async () => {
        const respuesta = await page.request.get("http://localhost:4000/api/eventos/activo/catalogo");
        expect(respuesta.ok()).toBeTruthy();
        const data = await respuesta.json();
        // Se deja constancia en el log de Playwright para transcribir ids
        // reales a QA_CONTEXT.md.
        console.log("CATALOGO_EVENTO_ACTIVO=" + JSON.stringify(data));
        expect(data.evento?.slug).toBe("QADIC26");
        expect(data.categorias).toHaveLength(4);
        expect(data.paquetes).toHaveLength(2);
        expect(data.workshops).toHaveLength(1);
    });
});
