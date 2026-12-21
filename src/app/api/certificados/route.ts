import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { getIonetaxClient } from "@/services/ionetax-client";

const MAX_PFX_BASE64_LENGTH = 5 * 1024 * 1024; // ~3.75 MB binario

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (session.rol !== "ADMIN") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const empresa = await prisma.empresa.findUnique({
    where: { id: session.empresaId },
    select: { rut: true },
  });
  if (!empresa) {
    return NextResponse.json({ error: "Empresa no encontrada" }, { status: 404 });
  }

  try {
    const apiClient = getIonetaxClient();
    const certificados = await apiClient.listarCertificados(empresa.rut);
    return NextResponse.json({ ok: true, certificados });
  } catch (err) {
    console.error("Error listarCertificados:", err);
    return NextResponse.json(
      { error: "No se pudo consultar los certificados en IoneTax API" },
      { status: 502 }
    );
  }
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (session.rol !== "ADMIN") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  let body: { pfxBase64?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
  }

  const rawPfx = String(body.pfxBase64 || "").trim();
  const password = String(body.password || "");

  if (!rawPfx) {
    return NextResponse.json(
      { error: "Debe seleccionar un archivo de certificado (.pfx o .p12)" },
      { status: 400 }
    );
  }
  if (rawPfx.length > MAX_PFX_BASE64_LENGTH) {
    return NextResponse.json(
      { error: "El archivo de certificado excede el tamaño máximo permitido" },
      { status: 400 }
    );
  }
  if (!password) {
    return NextResponse.json(
      { error: "Debe ingresar la contraseña del certificado" },
      { status: 400 }
    );
  }

  const empresa = await prisma.empresa.findUnique({
    where: { id: session.empresaId },
    select: { rut: true },
  });
  if (!empresa) {
    return NextResponse.json({ error: "Empresa no encontrada" }, { status: 404 });
  }

  try {
    const apiClient = getIonetaxClient();
    const res = await apiClient.cargarCertificado({
      rutEmpresa: empresa.rut,
      pfxBase64: rawPfx,
      password,
    });
    return NextResponse.json({ ok: true, ...res }, { status: 201 });
  } catch (err) {
    console.error("Error cargarCertificado:", err);
    return NextResponse.json(
      { error: "No se pudo cargar el certificado en IoneTax API. Verifique archivo y contraseña." },
      { status: 502 }
    );
  }
}
