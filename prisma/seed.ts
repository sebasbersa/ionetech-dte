import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const empresa = await prisma.empresa.upsert({
    where: { rut: "77262356-9" },
    update: {},
    create: {
      rut: "77262356-9",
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

  const existingCerts = await prisma.certificadoDigital.count({
    where: { empresaId: empresa.id },
  });

  if (existingCerts === 0) {
    const expDate = new Date();
    expDate.setDate(expDate.getDate() + 12); // < 15 días para demostrar alerta preventiva
    await prisma.certificadoDigital.create({
      data: {
        empresaId: empresa.id,
        nombreArchivo: "certificado_ionetech_2026.pfx",
        rutTitular: "19033897-5",
        fechaEmision: new Date("2025-12-05"),
        fechaVencimiento: expDate,
        activo: true,
      },
    });
  }

  const existingCafs = await prisma.archivoCaf.count({
    where: { empresaId: empresa.id },
  });

  if (existingCafs === 0) {
    const hoy = new Date();
    const enCincoMeses = new Date(hoy);
    enCincoMeses.setDate(enCincoMeses.getDate() + 150);

    await prisma.archivoCaf.create({
      data: {
        empresaId: empresa.id,
        tipoDte: 33,
        folioDesde: 100,
        folioHasta: 200,
        folioActual: 105,
        fechaAutorizacion: hoy,
        fechaVencimiento: enCincoMeses,
        xmlContenido:
          "<AUTORIZACION><CAF version=\"1.0\"><DA><RE>77262356-9</RE><TD>33</TD><RNG><D>100</D><H>200</H></RNG><FA>2026-10-20</FA></DA></CAF></AUTORIZACION>",
        estado: "ACTIVO",
        sincronizadoApi: true,
      },
    });

    // CAF vencido para Boleta (39) para demostrar bloqueo preventivo en UI
    const vencidoHace = new Date(hoy);
    vencidoHace.setDate(vencidoHace.getDate() - 10);
    const authVieja = new Date(vencidoHace);
    authVieja.setDate(authVieja.getDate() - 180);

    await prisma.archivoCaf.create({
      data: {
        empresaId: empresa.id,
        tipoDte: 39,
        folioDesde: 1,
        folioHasta: 500,
        folioActual: 45,
        fechaAutorizacion: authVieja,
        fechaVencimiento: vencidoHace,
        xmlContenido:
          "<AUTORIZACION><CAF version=\"1.0\"><DA><RE>77262356-9</RE><TD>39</TD><RNG><D>1</D><H>500</H></RNG><FA>2026-05-01</FA></DA></CAF></AUTORIZACION>",
        estado: "VENCIDO",
        sincronizadoApi: true,
      },
    });
  }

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
