import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { AppShell } from "@/components/AppShell";
import { PerfilClient } from "./PerfilClient";

export default async function PerfilPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <AppShell user={session}>
      <PerfilClient
        nombre={session.nombre}
        email={session.email}
        rol={session.rol}
      />
    </AppShell>
  );
}
