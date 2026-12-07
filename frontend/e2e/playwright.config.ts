import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

// Suite de QA end-to-end de "Eventos dinámicos" (Fase A: admin/configuración
// de evento). El backend (Express+Prisma, :4000) y el frontend (Next.js,
// :3000) YA deben estar corriendo antes de ejecutar `npx playwright test`
// desde esta carpeta — esta config NO los levanta (webServer omitido a
// propósito: el backend vive en otro proceso/paquete que Playwright no
// puede arrancar).
export default defineConfig({
    testDir: "./tests",
    timeout: 60_000,
    expect: { timeout: 10_000 },
    fullyParallel: false,
    // Un solo evento ACTIVO a la vez en todo el sistema (regla de negocio) —
    // correr specs en paralelo pisaría ese slot entre ellos. Workers: 1.
    workers: 1,
    retries: 0,
    reporter: [["list"]],
    use: {
        baseURL: "http://localhost:3000",
        trace: "retain-on-failure",
        screenshot: "only-on-failure",
    },
    projects: [
        {
            name: "setup",
            testMatch: /auth\.setup\.ts/,
        },
        {
            name: "chromium",
            use: {
                ...devices["Desktop Chrome"],
                storageState: path.join(__dirname, ".auth", "superadmin.json"),
            },
            dependencies: ["setup"],
        },
    ],
});
