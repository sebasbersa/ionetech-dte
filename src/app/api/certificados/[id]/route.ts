import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getIonetaxClient } from "@/services/ionetax-client";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (session.rol !== "ADMIN") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    return NextResponse.json({ error: "ID de certificado inválido" }, { status: 400 });
  }

  try {
    const apiClient = getIonetaxClient();
    const res = await apiClient.eliminarCertificado(id);
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    console.error("Error eliminarCertificado:", err);
    return NextResponse.json(
      { error: "No se pudo eliminar el certificado en IoneTax API" },
      { status: 502 }
    );
  }
}
