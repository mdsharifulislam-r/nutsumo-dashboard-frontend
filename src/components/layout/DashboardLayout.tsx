import { useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Button, Drawer } from "antd";
import { Lock } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { useStaffAccess } from "@/features/auth/access";
import { CallManager } from "@/features/call/CallManager";
import { BACKEND_URL } from "@/config";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

function NoAccess() {
  return (
    <GlassCard className="mx-auto mt-6 max-w-lg text-center">
      <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#fff1f3] text-[#FE375D]">
        <Lock size={18} />
      </span>
      <h2 className="text-lg font-semibold text-stone-900">You don&apos;t have access to this section</h2>
      <p className="mt-1 text-sm text-stone-500">
        Your staff account wasn&apos;t given this part of the dashboard. Ask a full-access admin if you need it.
      </p>
      <Link to="/">
        <Button type="primary" className="mt-4">
          Go to overview
        </Button>
      </Link>
    </GlassCard>
  );
}

export function DashboardLayout() {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const location = useLocation();
  const { canOpenPath } = useStaffAccess();

  return (
    <div className="flex min-h-screen bg-[#f6f4f1]">
      <div className="sticky top-0 hidden h-screen w-[248px] shrink-0 md:block">
        <Sidebar />
      </div>

      <Drawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        placement="left"
        title={null}
        closable={false}
        styles={{ body: { padding: 0, background: "#ffffff" } }}
        size={248}
      >
        <Sidebar mobile onNavigate={() => setMobileDrawerOpen(false)} />
      </Drawer>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onToggleSidebar={() => setMobileDrawerOpen(true)} />
        <main className="w-full flex-1 px-4 py-6 md:px-8 md:py-7">
          {canOpenPath(location.pathname) ? <Outlet /> : <NoAccess />}
        </main>
      </div>

      {/* Calls placed from Messages keep going while staff move between pages. */}
      <CallManager socketUrl={BACKEND_URL} />
    </div>
  );
}
