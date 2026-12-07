import { test as setup, expect } from "@playwright/test";
import path from "node:path";

// Login UNA sola vez como qa.super@local.test y se guarda el storageState
// (cookie admin_token) para que el resto de los specs lo reutilicen sin
// volver a loguearse — POST /api/auth/login tiene un rate limit de 10
// intentos/15min por IP (ver backend/src/lib/rateLimit.ts, adminLoginLimiter),
// y varios specs logueándose por su cuenta lo agotarían rápido.
const authFile = path.join(__dirname, "..", ".auth", "superadmin.json");

setup("login como qa.super@local.test", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Correo").fill("qa.super@local.test");
    await page.getByLabel("Contraseña").fill("PruebaQA2026!");
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL(/\/admin\/?$/);
    await page.context().storageState({ path: authFile });
});
