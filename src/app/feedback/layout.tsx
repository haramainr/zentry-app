import Sidebar from "@/components/Sidebar";
import Footer from "@/components/Footer";
import { getCachedAuthContext } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function FeedbackLayout({ children }: { children: React.ReactNode }) {
  const { user, profile: cachedProfile } = await getCachedAuthContext();
  
  if (!user) redirect("/login");

  const role: any = cachedProfile?.role || 'Sales';
  const subscriptionEndDate = cachedProfile?.subscription_end_date ?? null;
  const profile = cachedProfile ? { full_name: cachedProfile.full_name, role: cachedProfile.role } : null;

  return (
    <div className="flex stack-mobile app-layout-wrapper" style={{ height: '100vh', maxHeight: '100vh', overflow: 'hidden', backgroundColor: 'var(--bg-color)', position: 'relative' }}>
      <Sidebar role={role} subscriptionEndDate={subscriptionEndDate} profile={profile} />

      {/* Main Content Area */}
      <main style={{ flex: 1, height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1 }}>
          {children}
        </div>
        <Footer />
      </main>
    </div>
  );
}
