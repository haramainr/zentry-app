import Sidebar from "@/components/Sidebar";
import Footer from "@/components/Footer";
import { getCachedAuthContext } from "@/lib/supabase/server";

export default async function TimestampLayout({ children }: { children: React.ReactNode }) {
  const { profile: cachedProfile } = await getCachedAuthContext();
  const role: 'Sales' | 'Leader' | 'Manager' | 'Developer' | 'Admin' = (cachedProfile?.role as any) || 'Sales';
  const subscriptionEndDate = cachedProfile?.subscription_end_date ?? null;
  const profile = cachedProfile ? { full_name: cachedProfile.full_name, role: cachedProfile.role } : null;

  return (
    <div className="flex stack-mobile app-layout-wrapper" style={{ height: '100vh', maxHeight: '100vh', overflow: 'hidden', backgroundColor: '#F8FAFC', position: 'relative' }}>
      <Sidebar role={role} subscriptionEndDate={subscriptionEndDate} profile={profile} />

      <main style={{ flex: 1, height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', position: 'relative', backgroundColor: '#F8FAFC' }}>
        <div style={{ flex: 1, position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column' }}>
          {children}
        </div>
        <Footer />
      </main>
    </div>
  );
}
