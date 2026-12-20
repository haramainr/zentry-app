import { getCachedAuthContext } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import DeveloperExportClient from "@/components/DeveloperExportClient";

export const dynamic = "force-dynamic";

export default async function DeveloperExportPage() {
  const { user, profile } = await getCachedAuthContext();

  if (!user) redirect("/login");
  if (profile?.role !== "Developer") redirect("/sales");

  return (
    <div style={{ flex: 1, backgroundColor: "#09090B", minHeight: "100vh" }}>
      <DeveloperExportClient />
    </div>
  );
}
