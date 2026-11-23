import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { AppShell } from "@/components/AppShell";
import { EmpresaClient } from "./EmpresaClient";

export default async function EmpresaPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.rol !== "ADMIN") redirect("/?denied=1");

  const empresa = await prisma.empresa.findUnique({
    where: { id: session.empresaId },
  });

  if (!empresa) redirect("/");

  return (
    <AppShell user={session}>
      <EmpresaClient initialEmpresa={empresa} />
    </AppShell>
  );
}
