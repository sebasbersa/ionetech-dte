import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { CafPolicy } from "@/domain/caf";
import { DtePayloadBuilder, type SupportedDteType } from "@/domain/dte";
import { getIonetaxClient } from "@/services/ionetax-client";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const tipoDte = Number(body.tipoDte) as SupportedDteType;
    const isTesting = Boolean(body.isTesting);

    const empresa = await prisma.empresa.findUnique({
      where: { id: session.empresaId },
    });
    if (!empresa) {
      return NextResponse.json({ error: "Empresa emisora no encontrada" }, { status: 404 });
    }

    // Buscar CAF activo para este tipo de DTE
    const caf = await prisma.archivoCaf.findFirst({
      where: {
        empresaId: empresa.id,
        tipoDte,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!isTesting) {
      if (!caf) {
        return NextResponse.json(
          { error: `No existe un archivo CAF cargado para el DTE Tipo ${tipoDte}.` },
          { status: 400 }
        );
      }

      const health = CafPolicy.evaluate({
        folioDesde: caf.folioDesde,
        folioHasta: caf.folioHasta,
        folioActual: caf.folioActual,
        fechaVencimiento: caf.fechaVencimiento,
      });

      if (!health.vigente) {
        return NextResponse.json(
          { error: health.motivoBloqueo || "El CAF no se encuentra vigente para emitir." },
          { status: 400 }
        );
      }
    }

    const payload = DtePayloadBuilder.build({
      rutEmisor: empresa.rut,
      tipoDte,
      fechaEmision: body.fechaEmision || new Date().toISOString().slice(0, 10),
      formaPago: Number(body.formaPago || 1),
      glosaPago: body.glosaPago,
      isTesting,
      receptor: body.receptor,
      items: body.items,
    });

    const folioSugerido = isTesting ? 900001 : (caf?.folioActual ?? 1);
    const apiClient = getIonetaxClient();
    const apiResponse = await apiClient.emitirDte(payload, folioSugerido);

    // Guardar en PostgreSQL dentro de transacción atómica (RNF_06)
    const documento = await prisma.$transaction(async (tx) => {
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
          cafId: !isTesting && caf ? caf.id : null,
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

      if (!isTesting && caf) {
        const nextFolio = caf.folioActual + 1;
        await tx.archivoCaf.update({
          where: { id: caf.id },
          data: {
            folioActual: nextFolio,
            estado: nextFolio > caf.folioHasta ? "AGOTADO" : "ACTIVO",
          },
        });
      }

      return dte;
    });

    return NextResponse.json({
      ok: true,
      documento,
      payloadEnviado: payload,
      apiResponse,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error al emitir DTE";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
