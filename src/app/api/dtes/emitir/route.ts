import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { CafPolicy } from "@/domain/caf";
import { DtePayloadBuilder, isSupportedDteType } from "@/domain/dte";
import { getIonetaxClient } from "@/services/ionetax-client";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
  }

  try {
    const rawTipo = Number(body.tipoDte);
    if (!isSupportedDteType(rawTipo)) {
      return NextResponse.json(
        { error: "Tipo de documento no soportado (use 33, 34, 39, 56 o 61)" },
        { status: 400 }
      );
    }
    const tipoDte = rawTipo;
    const isTesting = Boolean(body.isTesting);

    const empresa = await prisma.empresa.findUnique({
      where: { id: session.empresaId },
    });
    if (!empresa) {
      return NextResponse.json({ error: "Empresa emisora no encontrada" }, { status: 404 });
    }

    const todayLocal = new Date().toLocaleDateString("en-CA", {
      timeZone: "America/Santiago",
    });

    const payload = DtePayloadBuilder.build({
      rutEmisor: isTesting ? "11111111-1" : empresa.rut,
      tipoDte,
      fechaEmision: String(body.fechaEmision || todayLocal),
      formaPago: Number(body.formaPago ?? 1),
      glosaPago: body.glosaPago ? String(body.glosaPago) : undefined,
      isTesting,
      esExento: typeof body.esExento === "boolean" ? body.esExento : undefined,
      receptor: body.receptor as Parameters<typeof DtePayloadBuilder.build>[0]["receptor"],
      referencia: body.referencia as Parameters<typeof DtePayloadBuilder.build>[0]["referencia"],
      items: body.items as Parameters<typeof DtePayloadBuilder.build>[0]["items"],
    });

    const apiClient = getIonetaxClient();

    // Transacción con bloqueo de fila CAF (SELECT ... FOR UPDATE) para evitar colisión de folios
    const documento = await prisma.$transaction(async (tx) => {
      let lockedCafId: string | null = null;
      let folioAsignado = 900001 + (Date.now() % 90000);

      if (!isTesting) {
        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            folio_desde: number;
            folio_hasta: number;
            folio_actual: number;
            fecha_vencimiento: Date;
          }>
        >`
          SELECT id, folio_desde, folio_hasta, folio_actual, fecha_vencimiento
          FROM archivos_caf
          WHERE empresa_id = ${empresa.id}
            AND tipo_dte = ${tipoDte}
            AND estado = 'ACTIVO'
          ORDER BY created_at DESC
          LIMIT 1
          FOR UPDATE
        `;

        const caf = rows[0];
        if (!caf) {
          throw new Error(`No hay un archivo CAF activo para el documento tipo ${tipoDte}.`);
        }

        const health = CafPolicy.evaluate({
          folioDesde: caf.folio_desde,
          folioHasta: caf.folio_hasta,
          folioActual: caf.folio_actual,
          fechaVencimiento: new Date(caf.fecha_vencimiento),
        });

        if (!health.vigente) {
          throw new Error(health.motivoBloqueo || "El CAF no se encuentra vigente para emitir.");
        }

        lockedCafId = caf.id;
        folioAsignado = caf.folio_actual;
      }

      const apiResponse = await apiClient.emitirDte(payload, folioAsignado);

      let clienteId: string | null = null;
      if (payload.receptor) {
        const cli = await tx.clienteReceptor.upsert({
          where: {
            empresaId_rut: {
              empresaId: empresa.id,
              rut: payload.receptor.rutRecep,
            },
          },
          update: {
            razonSocial: payload.receptor.rznSocRecep,
            giro: payload.receptor.giroRecep,
            direccion: payload.receptor.dirRecep,
            comuna: payload.receptor.cmnaRecep,
            ciudad: payload.receptor.ciudadRecep,
            correo: payload.receptor.correoRecep || null,
          },
          create: {
            empresaId: empresa.id,
            rut: payload.receptor.rutRecep,
            razonSocial: payload.receptor.rznSocRecep,
            giro: payload.receptor.giroRecep,
            direccion: payload.receptor.dirRecep,
            comuna: payload.receptor.cmnaRecep,
            ciudad: payload.receptor.ciudadRecep,
            correo: payload.receptor.correoRecep || null,
          },
        });
        clienteId = cli.id;
      }

      const dte = await tx.documentoTributario.create({
        data: {
          empresaId: empresa.id,
          usuarioId: session.userId,
          clienteId,
          cafId: lockedCafId,
          tipoDte,
          folio: apiResponse.dte.folio,
          fechaEmision: new Date(`${payload.fchEmis}T00:00:00.000Z`),
          formaPago: payload.fmaPago,
          glosaPago: payload.termPagoGlosa || null,
          mntNeto: payload.totales.mntNeto,
          mntExe: payload.totales.mntExe,
          tasaIva: payload.totales.tasaIVA,
          iva: payload.totales.iva,
          mntTotal: payload.totales.mntTotal,
          estadoSii: apiResponse.dte.estado,
          trackId: apiResponse.dte.trackId,
          apiDteId: apiResponse.dte.id,
          esPrueba: isTesting,
          tipoDocRef: payload.referencias?.[0]?.tipoDocRef ?? null,
          folioRef: payload.referencias?.[0]?.folioRef ?? null,
          fechaRef: payload.referencias?.[0]
            ? new Date(`${payload.referencias[0].fchRef}T00:00:00.000Z`)
            : null,
          codRef: payload.referencias?.[0]?.codRef ?? null,
          razonRef: payload.referencias?.[0]?.razonRef ?? null,
          detalles: {
            create: payload.detalles.map((d) => ({
              nroLinDet: d.nroLinDet,
              vlrCodigo: d.vlrCodigo || null,
              nmbItem: d.nmbItem,
              dscItem: d.dscItem || null,
              qtyItem: d.qtyItem,
              unmdItem: d.unmdItem,
              prcItem: d.prcItem,
              montoItem: d.montoItem,
            })),
          },
        },
        include: {
          detalles: true,
        },
      });

      if (lockedCafId) {
        const nextFolio = folioAsignado + 1;
        await tx.$executeRaw`
          UPDATE archivos_caf
          SET folio_actual = ${nextFolio},
              estado = CASE WHEN ${nextFolio} > folio_hasta THEN 'AGOTADO'::"EstadoCaf" ELSE 'ACTIVO'::"EstadoCaf" END
          WHERE id = ${lockedCafId}
        `;
      }

      return dte;
    });

    return NextResponse.json({
      ok: true,
      documento,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error al emitir DTE";
    const isClientError =
      message.includes("CAF") ||
      message.includes("RUT") ||
      message.includes("obligatorio") ||
      message.includes("ítem") ||
      message.includes("inválid") ||
      message.includes("cantidad") ||
      message.includes("precio") ||
      message.includes("Fecha") ||
      message.includes("referencia") ||
      message.includes("Referencia") ||
      message.includes("Complete");
    return NextResponse.json({ error: message }, { status: isClientError ? 400 : 500 });
  }
}
