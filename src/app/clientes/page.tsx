import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { AppShell } from "@/components/AppShell";
import { ClientesClient } from "./ClientesClient";

export default async function ClientesPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const clientes = await prisma.clienteReceptor.findMany({
    where: { empresaId: session.empresaId },
    include: {
      _count: { select: { documentos: true } },
    },
    orderBy: { razonSocial: "asc" },
  });

  const serialized = clientes.map((c) => ({
    id: c.id,
    rut: c.rut,
    razonSocial: c.razonSocial,
    giro: c.giro,
    direccion: c.direccion,
    comuna: c.comuna,
    ciudad: c.ciudad,
    correo: c.correo,
    documentosCount: c._count.documentos,
  }));

  return (
    <AppShell user={session}>
      <ClientesClient initialClientes={serialized} />
    </AppShell>
  );
}
