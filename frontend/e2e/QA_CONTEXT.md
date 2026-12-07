# QA Context — Fase A (admin / configuración de evento)

Handoff para las Fases B (registro público) y C (competencia/jueceo/ganadores),
que corren en agentes separados. Todo lo de abajo refleja el estado REAL de la
base de datos local al terminar esta fase (verificado contra la API, no
asumido). La suite completa vive en `frontend/e2e/` y corre con:

```
cd frontend/e2e
npx playwright test
```

Requiere que `backend` (puerto 4000) y `frontend` (puerto 3000) ya estén
corriendo. Usa un solo worker a propósito (`workers: 1` en
`playwright.config.ts`) — solo puede haber un evento `ACTIVO` a la vez, así
que las specs no pueden correr en paralelo entre sí.

## Credenciales de los fixtures QA

Todas con la misma contraseña: `PruebaQA2026!`. Creadas directo en la base con
`backend/src/scripts/seedQaFixtures.ts` (idempotente, `upsert` — correrlo de
nuevo no duplica nada). **Nunca** tocan a los 5 `AdminUser` reales del cliente.

| Correo | Rol | Notas |
|---|---|---|
| `qa.super@local.test` | SUPER_ADMIN | Cuenta con la que corre toda la suite (login una sola vez, `auth.setup.ts`, storageState reusado). |
| `qa.juez1@local.test` | JUEZ | Asignado a QADIC26, escenario "Escenario Principal", precargado para calificar BGIRLS. |
| `qa.juez2@local.test` | JUEZ | Igual que juez1. |
| `qa.juez3@local.test` | JUEZ | Igual que juez1. |
| `qa.juez4@local.test` | JUEZ | Asignado a QADIC26 y al escenario, **NO** precargado para BGIRLS (cae al default: cuenta igual en las demás categorías sin precarga propia). |
| `qa.juez5@local.test` | JUEZ | Igual que juez4. |
| `qa.staffacceso@local.test` | STAFF_ACCESO | Asignado a QADIC26. |

## Evento activo: QADIC26

- **id**: `a35208dc-580e-42de-96a7-81101d14587c`
- **slug**: `QADIC26`
- **nombre**: "QA Playwright Diciembre"
- **estatus**: `ACTIVO` (y debe seguir así — es el único evento activo del sistema)
- esPrueba: `false` (evento real, pasa por Stripe normalmente)

### Categorías

| nombre | id | tipoParticipacion | usaPreseleccion | permiteAnticipo |
|---|---|---|---|---|
| BBOYS | `f768f58a-1df6-4fed-8e20-9588cb76893f` | COMPETIDOR | true | false |
| BGIRLS | `04a24ac9-d125-49f2-acd8-d014bbebf49c` | COMPETIDOR | true | **true** |
| OPEN 1v1 | `dd9eb822-e080-4501-b449-35211d95aee8` | COMPETIDOR | **false** (bracket directo, sin Preselección) | false |
| PÚBLICO GENERAL | `e4c08beb-d7c2-4e9a-b076-419395247ef9` | **PUBLICO** | true (sin efecto, no compite) | false |

### Paquetes

| nombre | id | tipoParticipacion | precio |
|---|---|---|---|
| Pase Competidor | `0a904255-cd96-4cf3-ab65-0b9f342181c3` | COMPETIDOR | $800.00 MXN |
| Acceso General | `4c228126-dae2-4e63-99f1-b650621302ce` | PUBLICO | $300.00 MXN |

### Workshop

- "Power Moves" — `883eff36-7cd4-4d11-bdd7-fd84c982d5fb` — BREAKING #1 — instructor "DJ QA" — $250.00 MXN.

### Escenario

- "Escenario Principal" — `40d59e3f-8122-4267-9dcf-4d5dafe80b0d`.

### Jueces precargados para BGIRLS

- **Asignados (3)**: QA Juez 1, QA Juez 2, QA Juez 3.
- **NO asignados (2)**: QA Juez 4, QA Juez 5 — déjalos así para que Fase C pueda
  confirmar que un juez fuera de la precarga recibe 403 al intentar calificar
  BGIRLS por API directa (`POST /api/competencia/preseleccion/:registrationId/calificar`
  o `.../enfrentamientos/:id/calificar`), y que el denominador de "cuántos
  jueces faltan calificar" en esa categoría es 3, no 5.
- Las demás categorías (BBOYS, OPEN 1v1) **no tienen precarga propia** → caen
  al comportamiento default: cuentan los 5 jueces QA activos del evento.

## Otros eventos que quedaron en la base (inofensivos, no hace falta borrarlos)

- **QA Prueba Stripe** (`QAPRUEBA`, id `c89e273e-d4c1-41e9-94b3-a9a5c43bc55a`) — `esPrueba: true`, estatus **FINALIZADO** (se activó, se probó y se finalizó para liberar el slot de "único evento activo"). Ver resultado abajo.
- **QA Duplicado** (`QADUP`, id `c53b77ff-9e3e-4477-849a-b3793f3e192a`) — clon de QADIC26, estatus **BORRADOR** (nunca se activa: solo puede haber un evento activo y debe seguir siendo QADIC26).

## Resultados de las pruebas (1.1 a 1.5)

### 1.1 — Evento de prueba (`01-evento-prueba.spec.ts`)
**Confirmado**: un registro completo en un evento con `esPrueba=true` jamás
pasa por Stripe. El `checkoutUrl` que devuelve `POST /api/registrations`
redirige directo a `/registro/exito?session_id=test_<uuid>` (nunca a
`checkout.stripe.com`), la página muestra el pase + QR de inmediato (primer
poll de `GET /api/registrations/by-session/:id`, sin esperar ningún
webhook), y el registro queda en la base con `estatusPago: "PAGADO"`,
`competidorId` asignado y `stripeSessionId` con prefijo `test_`. El evento
se finalizó después para liberar el slot.

### 1.2 — Completitud / bloqueo (`02-completitud.spec.ts`)
**Confirmado**: QADIC26 recién creado (sin categorías/paquetes/escenarios)
no se deja activar — `PATCH /api/eventos/:id {estatus: "ACTIVO"}` responde
400 con `"No se puede activar: faltan categorías, paquetes, escenarios."`,
y el checklist visual de la fila muestra ✗ en los 3 antes del intento.

### 1.3 — Configuración completa (`03-configuracion-evento.spec.ts`)
**Confirmado**: tras crear las 4 categorías, 2 paquetes, 1 workshop y 1
escenario, el checklist pasa a ✓✓✓ y `PATCH .../estatus=ACTIVO` ya no da
error — queda `ACTIVO`.

### 1.4 — Duplicar evento (`04-duplicar-evento.spec.ts`)
**Confirmado**: "Duplicar" sobre QADIC26 crea "QA Duplicado" (`QADUP`) en
BORRADOR con las mismas 4 categorías / 2 paquetes / 1 workshop (mismos
nombres y flags) — y **sin** escenarios (a propósito, no se clonan: son
tarimas físicas propias de cada venue). QADIC26 sigue siendo el único
evento `ACTIVO`.

### 1.5 — Staff y jueces asignados (`05-jueces-asignados.spec.ts`)
**Confirmado**: intentar dar de alta `qa.staffacceso@local.test` de nuevo
desde el formulario de `/admin/usuarios` responde 409 "Ese correo ya tiene
una cuenta" (correo duplicado) — se ligaron las 6 cuentas a QADIC26 vía el
PATCH real de `/api/admins/:id` (acepta `eventoId` aunque el formulario de
edición no lo expone), y los 5 jueces quedaron con el escenario "Escenario
Principal" asignado desde el UI. BGIRLS quedó con 3 de 5 jueces precargados
(persistencia confirmada tras recargar la página).

**PÚBLICO GENERAL confirmado ausente** de `/admin/competencia` (visual +
API). `GET /api/competencia/categorias` — el endpoint que alimentan por
igual `/admin/competencia`, `/admin/jueceo`, `/pantalla` y `/resultados`
(los 4 llaman a la misma función `getCategoriasEstado()`, ver
`backend/src/routes/competencia.ts`) — sigue filtrando
`tipoParticipacion: "COMPETIDOR"` server-side; la regresión sigue arreglada.

## Bug de la app encontrado y corregido

**No se podía crear un Escenario para un evento que todavía no estaba
`ACTIVO`** — bloqueaba por completo el flujo de activación de un evento
nuevo.

- **Dónde estaba**: `frontend/src/app/admin/(protected)/escenarios/page.tsx`.
  Esa página solo resolvía escenarios contra `getEventoActivo()` (el evento
  con estatus `ACTIVO`) — si no había ninguno activo, o si el que se estaba
  configurando todavía era `BORRADOR`, no había forma de crear un escenario
  para él desde el UI.
- **Por qué era un bloqueo real**: `PATCH /api/eventos/:id` (
  `backend/src/routes/eventos.ts`) exige `escenarios > 0` para poder pasar un
  evento a `ACTIVO` (ver el checklist de completitud). Con la única pantalla
  de escenarios atada al evento activo, un evento `BORRADOR` nuevo nunca
  podía cumplir ese requisito — no se podía activar sin escenario, y no se
  podía crear un escenario sin ya estar activo. Circular, sin salida desde
  el UI (el backend sí lo permitía vía API directa, el frontend no lo
  exponía).
- **Qué se cambió**: se agregó un tab "Escenarios" dentro de la
  configuración de cada evento en `/admin/eventos`, con el mismo patrón que
  ya usan Categorías/Paquetes/Workshops/Jueces (que sí operan por `eventoId`
  sin importar el estatus):
  - Nuevo archivo `frontend/src/components/admin/eventos/PanelEscenarios.tsx`.
  - `frontend/src/components/admin/eventos/constants.ts` — se agregó
    `"escenarios"` a la unión `PanelEvento` y a `PANEL_LABEL`.
  - `frontend/src/components/admin/eventos/FilaEvento.tsx` — se agregó el
    tab "Escenarios" al `TabBar` y el render del nuevo panel.
  - La página standalone `/admin/escenarios` se deja intacta (sigue siendo
    útil para administrar escenarios del evento activo desde la navegación
    principal); esto solo agrega la vía que faltaba para configurar un
    evento ANTES de activarlo.
- Verificado con `npx tsc --noEmit` limpio en `frontend/` después del
  cambio, y con `03-configuracion-evento.spec.ts` creando el escenario de
  QADIC26 estando todavía en `BORRADOR`.

No se encontraron otros bugs de la aplicación. Un ajuste que SÍ fue solo de
mi propio test (no de la app): el checkbox "Compite" de `FilaCategoria`
(toggle de `usaPreseleccion`) es un input controlado por el estado del
servidor sin update optimista — justo después del click, antes de que el
`PATCH`/`recargar()` resuelvan, React repinta con el valor viejo y
Playwright's `.uncheck()` (que valida el cambio de forma síncrona) lo
reporta como fallido aunque el PATCH sí se aplicó correctamente. Se resolvió
en el test haciendo `click()` + `expect(...).not.toBeChecked()` por separado
(con margen para el round-trip real) en vez de `.uncheck()` — ver el
comentario en `helpers.ts` (`desactivarPreseleccion`).

## Archivos de la suite

- `frontend/e2e/playwright.config.ts` — config (`baseURL: http://localhost:3000`, 1 worker, proyecto `setup` + `chromium`).
- `frontend/e2e/tests/auth.setup.ts` — login único como `qa.super@local.test`, guarda `storageState` en `.auth/superadmin.json` (reusado por todos los specs — el login de admin tiene rate limit de 10/15min por IP).
- `frontend/e2e/tests/datos.ts` — nombres/slugs compartidos entre specs (NO es un spec, a propósito — ver el comentario ahí sobre por qué no se comparten constantes importando entre archivos `*.spec.ts`).
- `frontend/e2e/tests/helpers.ts` — helpers de UI reutilizables (crear evento/categoría/paquete/workshop/escenario, llenar el wizard de `/registro`, etc.).
- `frontend/e2e/tests/01-evento-prueba.spec.ts` — 1.1.
- `frontend/e2e/tests/02-completitud.spec.ts` — 1.2 (crea QADIC26 vacío).
- `frontend/e2e/tests/03-configuracion-evento.spec.ts` — 1.3 (termina de configurar y activa QADIC26).
- `frontend/e2e/tests/04-duplicar-evento.spec.ts` — 1.4.
- `frontend/e2e/tests/05-jueces-asignados.spec.ts` — 1.5.
- `frontend/e2e/fixtures/foto-qa.jpg` — JPEG sintético de 900×900 (generado con `sharp`) para el campo "Foto" del registro.
- Los archivos numerados (`01`–`05`) corren en ese orden por diseño: `01` activa y libera su propio evento de prueba ANTES de que `03` active QADIC26 (solo puede haber un evento `ACTIVO` a la vez).

## Scripts de soporte (backend)

- `backend/src/scripts/seedQaFixtures.ts` (`npm run qa-seed-fixtures`) — crea/actualiza las 7 cuentas QA (idempotente).
- `backend/src/scripts/qaAsignarEventoQADIC26.ts` (`npm run qa-asignar-evento`) — equivalente por base de datos de lo que el primer test de `05-jueces-asignados.spec.ts` ya hace en vivo vía API (`PATCH /api/admins/:id`); solo por si se necesita re-ligar las cuentas fuera de la suite de Playwright.
