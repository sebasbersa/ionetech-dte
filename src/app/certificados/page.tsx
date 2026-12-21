import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { getIonetaxClient, type CertificadoApiItem } from "@/services/ionetax-client";
import { AppShell } from "@/components/AppShell";
import { CertificadosClient } from "./CertificadosClient";

export default async function CertificadosPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.rol !== "ADMIN") redirect("/?denied=1");

  const empresa = await prisma.empresa.findUnique({
    where: { id: session.empresaId },
    select: { rut: true },
  });

  let certificados: CertificadoApiItem[] = [];
  let apiError: string | null = null;

  if (empresa) {
    try {
      const apiClient = getIonetaxClient();
      certificados = await apiClient.listarCertificados(empresa.rut);
    } catch {
      apiError = "No se pudo consultar IoneTax API para obtener los certificados.";
    }
  }

  return (
    <AppShell user={session}>
      <CertificadosClient initialCertificados={certificados} initialError={apiError} />
    </AppShell>
  );
}
