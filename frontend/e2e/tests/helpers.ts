import { expect, type Page } from "@playwright/test";
import path from "node:path";

export const QA_PASSWORD = "PruebaQA2026!";

export const FOTO_FIXTURE = path.join(__dirname, "..", "fixtures", "foto-qa.jpg");

/** "YYYY-MM-DD" a partir de hoy + N días — usado para fechas de evento e
 * inputs type=date, siempre futuras sin importar cuándo corra la suite. */
export function fechaFutura(diasDesdeHoy: number): string {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + diasDesdeHoy);
    return fecha.toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" de un adulto (28 años) — evita la rama de "menor de edad"
 * (contacto de emergencia obligatorio) en el formulario de /registro. */
export function fechaNacimientoAdulto(): string {
    const fecha = new Date();
    fecha.setFullYear(fecha.getFullYear() - 28);
    return fecha.toISOString().slice(0, 10);
}

/**
 * La Card de un evento dentro de /admin/eventos, localizada por su nombre
 * visible. Cada FilaEvento es un <Card> (div.rounded-lg.border.border-boss-border)
 * que solo repite el nombre del evento en su encabezado — las tarjetas
 * anidadas de categorías/paquetes/etc. dentro de un tab expandido no
 * contienen ese texto, así que .first() siempre resuelve a la tarjeta
 * exterior correcta.
 */
export function filaEvento(page: Page, nombre: string) {
    return page.locator("div.rounded-lg.border.border-boss-border", { hasText: nombre }).first();
}

// Clicar el tab de una fila YA abierta en ese mismo tab la COLIERRA (ver
// onSeleccionarPanel en EventosContenido: un segundo click sobre el panel ya
// activo lo colapsa) — por eso esto es idempotente (solo clica si el panel
// pedido no está ya abierto) en vez de clicar sin condición en cada llamada.
// Los helpers crear*() de abajo YA NO abren el tab por su cuenta — ábrelo
// una vez desde el test antes de una tanda de creaciones del mismo tipo.
export async function abrirTabEvento(
    page: Page,
    nombreEvento: string,
    tab: "Categorías" | "Jueces" | "Paquetes" | "Workshops" | "Escenarios" | "Academias" | "Precios" | "Textos",
) {
    const fila = filaEvento(page, nombreEvento);
    const boton = fila.getByRole("button", { name: tab, exact: true });
    const yaAbierto = await fila.getByRole("heading", { name: tab, exact: true }).isVisible().catch(() => false);
    if (!yaAbierto) {
        await boton.click();
    }
}

export async function crearEventoDesdeAdmin(
    page: Page,
    opts: {
        nombre: string;
        slug: string;
        fechaInicio: string;
        fechaFin: string;
        esPrueba?: boolean;
    },
) {
    await page.goto("/admin/eventos");
    await page.getByLabel("Nombre").fill(opts.nombre);
    await page.getByLabel("Slug").fill(opts.slug);
    await page.getByLabel("Fecha de inicio").fill(opts.fechaInicio);
    await page.getByLabel("Fecha de fin").fill(opts.fechaFin);
    if (opts.esPrueba) {
        await page.getByLabel(/Evento de prueba/).check();
    }
    await page.getByRole("button", { name: "Crear evento", exact: true }).click();
    await expect(filaEvento(page, opts.nombre)).toBeVisible();
}

// Nota sobre el scoping: `expandidoId` (en EventosContenido) es un solo id
// global, así que cuanto mucho UN tab de UNA fila está abierto a la vez en
// toda la página — basta con buscar dentro de `fila` directo, sin necesidad
// de aislar más el panel (los labels/placeholders se repiten entre paneles,
// p.ej. "Nombre"/"Tipo"/"Precio MXN", pero nunca dos paneles están montados
// al mismo tiempo).
export async function crearCategoria(
    page: Page,
    nombreEvento: string,
    opts: {
        nombre: string;
        tipoParticipacion?: "Competidor" | "Público";
        esOpenStyle?: boolean;
        permiteAnticipo?: boolean;
    },
) {
    await abrirTabEvento(page, nombreEvento, "Categorías");
    const fila = filaEvento(page, nombreEvento);
    await fila.getByPlaceholder("Nombre").fill(opts.nombre);
    if (opts.tipoParticipacion) {
        await fila.getByLabel("Tipo").selectOption({ label: opts.tipoParticipacion });
    }
    if (opts.esOpenStyle) {
        await fila.getByLabel(/^Open Style$/).check();
    }
    if (opts.permiteAnticipo) {
        await fila.getByLabel(/Permite anticipo/).check();
    }
    await fila.getByRole("button", { name: "Agregar", exact: true }).click();
    await expect(fila.getByText(opts.nombre, { exact: false }).first()).toBeVisible();
}

export async function crearPaquete(
    page: Page,
    nombreEvento: string,
    opts: { nombre: string; descripcion?: string; precioMXN: string; tipoParticipacion?: "Competidor" | "Público" },
) {
    await abrirTabEvento(page, nombreEvento, "Paquetes");
    const fila = filaEvento(page, nombreEvento);
    await fila.getByPlaceholder("Nombre").fill(opts.nombre);
    if (opts.descripcion) {
        await fila.getByLabel("Descripción").fill(opts.descripcion);
    }
    await fila.getByLabel("Precio MXN").fill(opts.precioMXN);
    if (opts.tipoParticipacion) {
        await fila.getByLabel("Tipo").selectOption({ label: opts.tipoParticipacion });
    }
    await fila.getByRole("button", { name: "Agregar", exact: true }).click();
    await expect(fila.getByText(opts.nombre, { exact: false }).first()).toBeVisible();
}

export async function crearWorkshop(
    page: Page,
    nombreEvento: string,
    opts: { tipo?: "Breaking" | "Open Style"; numero: string; nombre: string; instructor: string; precioMXN: string },
) {
    await abrirTabEvento(page, nombreEvento, "Workshops");
    const fila = filaEvento(page, nombreEvento);
    if (opts.tipo) {
        await fila.getByLabel("Tipo").selectOption({ label: opts.tipo });
    }
    await fila.getByLabel("N° (1–3)").fill(opts.numero);
    await fila.getByLabel("Nombre").fill(opts.nombre);
    await fila.getByLabel("Instructor").fill(opts.instructor);
    await fila.getByLabel("Precio MXN").fill(opts.precioMXN);
    await fila.getByRole("button", { name: "Agregar", exact: true }).click();
    await expect(fila.getByText(opts.nombre, { exact: false }).first()).toBeVisible();
}

// La casilla "Compite" en la fila de una categoría (ver FilaCategoria.tsx)
// es, pese al nombre, el toggle de `usaPreseleccion` — no hay forma de
// fijarlo al crear (FormularioNuevaCategoria no lo expone), así que las
// categorías que deben nacer con usaPreseleccion=false (ej. "OPEN 1v1", que
// va directo a bracket sin pasar por Preselección) se crean con el default
// (true) y se desmarcan aquí después. Asume que el tab "Categorías" ya está
// abierto.
export async function desactivarPreseleccion(page: Page, nombreEvento: string, nombreCategoria: string) {
    const fila = filaEvento(page, nombreEvento);
    const filaCategoria = fila
        .locator("span.text-white", { hasText: nombreCategoria })
        .locator("xpath=ancestor::div[contains(@class,'rounded-md')][1]");
    // No usar `.uncheck()`: es un checkbox controlado por el estado del
    // servidor (checked=categoria.usaPreseleccion), sin update optimista —
    // justo después del click, antes de que el PATCH/recargar() resuelvan,
    // React todavía repinta con el valor viejo (checked=true) y `.uncheck()`
    // falla con "Clicking the checkbox did not change its state" porque
    // valida el cambio de forma síncrona. Se clica una vez y se espera el
    // estado final por separado, con margen para el round-trip real.
    const checkbox = filaCategoria.getByLabel("Compite");
    if (await checkbox.isChecked()) {
        await checkbox.click();
    }
    await expect(checkbox).not.toBeChecked({ timeout: 10_000 });
}

export async function crearEscenario(page: Page, nombreEvento: string, opts: { nombre: string }) {
    await abrirTabEvento(page, nombreEvento, "Escenarios");
    const fila = filaEvento(page, nombreEvento);
    await fila.getByLabel("Nombre").fill(opts.nombre);
    await fila.getByRole("button", { name: "Crear escenario", exact: true }).click();
    await expect(fila.getByText(opts.nombre, { exact: false }).first()).toBeVisible();
}

export async function pasarEventoA(page: Page, nombreEvento: string, estatus: string) {
    const fila = filaEvento(page, nombreEvento);
    await fila.getByRole("button", { name: `Pasar a ${estatus}`, exact: true }).click();
}

type DatosRegistroWizard = {
    tipoParticipacion: "COMPETIDOR" | "PUBLICO";
    nombres: string;
    apellidos: string;
    nombreArtistico?: string;
    fechaNacimiento: string;
    sexo: "MASCULINO" | "FEMENINO";
    nacionalidad?: string;
    categoriaNombre: string;
    estado?: string;
    ciudad: string;
    paqueteNombre: string;
    correo: string;
    telefono: string;
    conFoto?: boolean;
    esPrueba?: boolean;
};

/**
 * Llena el wizard público de /registro paso a paso (asume que la página ya
 * está en /registro y el catálogo del evento activo ya cargó).
 *
 * Usa selectores por atributo `name` (el que pone react-hook-form al hacer
 * `register(...)`) en vez de `getByLabel` para los <select>: el nombre
 * accesible de un <select> envuelto implícitamente en un <label> (sin
 * aria-label) se recalcula con el texto de la opción ACTUALMENTE
 * seleccionada (regla "name from content" de accname) — en cuanto se elige
 * "Ciudad de México" en el combo de Estado, su nombre accesible pasa a
 * contener la palabra "Ciudad" y choca con el campo real "Ciudad" de al
 * lado (strict-mode violation). Por `name` no hay ambigüedad posible.
 */
export async function llenarWizardRegistro(page: Page, datos: DatosRegistroWizard) {
    // Paso 1: Datos personales
    await page.locator('select[name="tipoParticipacion"]').selectOption(datos.tipoParticipacion);
    await page.locator('input[name="nombres"]').fill(datos.nombres);
    await page.locator('input[name="apellidos"]').fill(datos.apellidos);
    if (datos.tipoParticipacion === "COMPETIDOR") {
        await page.locator('input[name="nombreArtistico"]').fill(datos.nombreArtistico ?? "QA Dancer");
    }
    await page.locator('input[name="fechaNacimiento"]').fill(datos.fechaNacimiento);
    await page.locator('select[name="sexo"]').selectOption(datos.sexo);
    // El <select> visible de Nacionalidad no tiene `name` (se controla a
    // mano con setValue) — solo el input oculto que lo acompaña dentro del
    // mismo <label> lo tiene.
    await page
        .locator('label:has(input[name="nacionalidad"]) select')
        .selectOption({ label: datos.nacionalidad ?? "Mexicana" });
    await page.getByRole("button", { name: "Siguiente" }).click();

    // Paso 2: Categoría
    await page.locator('select[name="categoriaId"]').selectOption({ label: datos.categoriaNombre });
    await page.locator('select[name="estado"]').selectOption({ label: datos.estado ?? "Ciudad de México" });
    await page.locator('input[name="ciudad"]').fill(datos.ciudad);
    await page.locator('select[name="paqueteId"]').selectOption({ label: datos.paqueteNombre });
    await page.getByRole("button", { name: "Siguiente" }).click();

    // Paso 3: Contacto y foto
    await page.locator('input[name="correo"]').fill(datos.correo);
    await page.locator('input[name="telefono"]').fill(datos.telefono);
    if (datos.tipoParticipacion === "COMPETIDOR" && datos.conFoto !== false) {
        await page.locator('label:has(input[name="fotoUrl"]) input[type="file"]').setInputFiles(FOTO_FIXTURE);
        await expect(page.getByText("Foto lista para tu perfil")).toBeVisible({ timeout: 20_000 });
    }
    await page.getByRole("button", { name: "Siguiente" }).click();

    // Paso 4: Legal
    if (datos.tipoParticipacion === "COMPETIDOR") {
        await page.locator('input[name="aceptaReglamento"]').check();
    }
    await page.locator('input[name="aceptaAvisoPrivacidad"]').check();
    await page.locator('input[name="aceptaPoliticaCancelacion"]').check();
    await page.getByRole("button", { name: "Siguiente" }).click();

    // Paso 5: Resumen -> enviar
    await page.getByRole("button", { name: /Confirmar/ }).click();
}
