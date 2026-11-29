import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/rbac";
import { AppShell } from "@/components/navigation/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  return <AppShell user={user}>{children}</AppShell>;
}
