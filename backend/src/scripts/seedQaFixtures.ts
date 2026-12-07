// Script de una sola corrida para sembrar las cuentas de QA usadas por la
// suite de Playwright (Fase A/B/C de "Eventos dinámicos"). Idempotente (usa
// upsert) — correrlo varias veces no duplica cuentas ni rompe nada.
//
// NO toca los 5 AdminUser reales del cliente (cesar@, armando@, christian@,
// david@, davidpromontorfarias@gmail.com) — solo crea/actualiza las cuentas
// @local.test.
//
// Uso: npx ts-node src/scripts/seedQaFixtures.ts
import "dotenv/config";
import { prisma } from "../lib/prisma";
import { hashPassword } from "../lib/auth";

const PASSWORD = "PruebaQA2026!";

async function main() {
    const passwordHash = await hashPassword(PASSWORD);

    const cuentas: { nombre: string; correo: string; rol: "SUPER_ADMIN" | "JUEZ" | "STAFF_ACCESO" }[] = [
        { nombre: "QA Super Admin", correo: "qa.super@local.test", rol: "SUPER_ADMIN" },
        { nombre: "QA Juez 1", correo: "qa.juez1@local.test", rol: "JUEZ" },
        { nombre: "QA Juez 2", correo: "qa.juez2@local.test", rol: "JUEZ" },
        { nombre: "QA Juez 3", correo: "qa.juez3@local.test", rol: "JUEZ" },
        { nombre: "QA Juez 4", correo: "qa.juez4@local.test", rol: "JUEZ" },
        { nombre: "QA Juez 5", correo: "qa.juez5@local.test", rol: "JUEZ" },
        { nombre: "QA Staff Acceso", correo: "qa.staffacceso@local.test", rol: "STAFF_ACCESO" },
    ];

    for (const cuenta of cuentas) {
        const admin = await prisma.adminUser.upsert({
            where: { correo: cuenta.correo },
            create: { nombre: cuenta.nombre, correo: cuenta.correo, rol: cuenta.rol, passwordHash, activo: true },
            update: { nombre: cuenta.nombre, rol: cuenta.rol, activo: true, passwordHash },
        });
        console.log(`OK: ${admin.rol} "${admin.nombre}" <${admin.correo}> (id ${admin.id})`);
    }
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
