import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { AppShell } from "@/components/AppShell";
import { UsuariosClient } from "./UsuariosClient";

export default async function UsuariosPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.rol !== "ADMIN") redirect("/?denied=1");

  const usuarios = await prisma.usuario.findMany({
    where: { empresaId: session.empresaId },
    select: {
      id: true,
      nombre: true,
      email: true,
      rol: true,
      activo: true,
      createdAt: true,
    },
    orderBy: [{ activo: "desc" }, { nombre: "asc" }],
  });

  const serialized = usuarios.map((u) => ({
    ...u,
    createdAt: u.createdAt.toISOString().slice(0, 10),
  }));

  return (
    <AppShell user={session}>
      <UsuariosClient currentUserId={session.userId} initialUsuarios={serialized} />
    </AppShell>
  );
}
