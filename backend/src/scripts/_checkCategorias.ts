import "dotenv/config";
import { prisma } from "../lib/prisma";

async function main() {
    const evento = await prisma.evento.findFirst({ where: { nombre: "THE BOSS - December" } });
    if (!evento) return;
    const categorias = await prisma.categoriaEvento.findMany({ where: { eventoId: evento.id } });
    console.log(JSON.stringify(categorias, null, 2));

    const paquetes = await prisma.paqueteEvento.findMany({ where: { eventoId: evento.id } });
    console.log("PAQUETES:", JSON.stringify(paquetes, null, 2));
}

main().finally(() => prisma.$disconnect());
