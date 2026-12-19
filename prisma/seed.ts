import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const empresa = await prisma.empresa.upsert({
    where: { rut: "11111111-1" },
    update: {},
    create: {
      rut: "11111111-1",
      razonSocial: "IONETECH SPA",
      giro: "DESARROLLO DE SOFTWARE Y SERVICIOS INFORMATICOS",
      direccion: "Av. Providencia 1234, Of. 502",
      comuna: "PROVIDENCIA",
      ciudad: "SANTIAGO",
      acteco: "620100",
    },
  });

  const adminHash = await bcrypt.hash("Admin2026!", 10);
  const emisorHash = await bcrypt.hash("Emisor2026!", 10);

  await prisma.usuario.upsert({
    where: { email: "admin@ionetech.cl" },
    update: {},
    create: {
      empresaId: empresa.id,
      nombre: "Sebastian Berrios (Admin)",
      email: "admin@ionetech.cl",
      passwordHash: adminHash,
      rol: "ADMIN",
    },
  });

  await prisma.usuario.upsert({
    where: { email: "emisor@ionetech.cl" },
    update: {},
    create: {
      empresaId: empresa.id,
      nombre: "Operador Emisor",
      email: "emisor@ionetech.cl",
      passwordHash: emisorHash,
      rol: "EMISOR",
    },
  });

  console.log("Seed completado para empresa:", empresa.razonSocial);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
