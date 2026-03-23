import { useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { logoutRequest, profileRequest } from "../../services/auth.service";
import { ApiError, getAuthToken } from "../../services/http";
import Sidebar, { type SidebarItem } from "./Sidebar";
import Topbar from "./Topbar";
import Footer from "../Footer";

type Props = {
  title?: string;
  items: SidebarItem[];
  activeId: string;
  onSelect: (id: string) => void;
  children: ReactNode;
};

function parseJwtName(token: string | null): { name: string; email: string } {
  if (!token) return { name: "", email: "" };
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return { name: "", email: "" };
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json = atob(padded);
    const payload = JSON.parse(json) as any;
    const first = String(payload.first_name || "");
    const last = String(payload.last_name || "");
    const email = String(payload.email || "");
    const name = `${first} ${last}`.trim();
    return { name, email };
  } catch {
    return { name: "", email: "" };
  }
}

export default function DashboardLayout({ title, items, activeId, onSelect, children }: Props) {
  const navigate = useNavigate();
  const token = getAuthToken();
  const base = useMemo(() => parseJwtName(token), [token]);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profile, setProfile] = useState<{ name: string; email: string } | null>(base.name || base.email ? base : null);

  const onToggleSidebar = () => setSidebarOpen((v) => !v);

  const onLogout = async () => {
    await logoutRequest();
    navigate("/login");
  };

  const onOpenProfile = async () => {
    try {
      const res = await profileRequest();
      const u = (res.data as any)?.user;
      const name = `${u?.first_name || ""} ${u?.last_name || ""}`.trim();
      setProfile({ name, email: String(u?.email || "") });
    } catch (e) {
      // No bloqueamos UX por perfil
      if (e instanceof ApiError && e.status === 401) {
        navigate("/login");
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950">
      <Topbar
        title={title}
        user={profile}
        onToggleSidebar={onToggleSidebar}
        onLogout={onLogout}
        onOpenProfile={onOpenProfile}
      />

      <div className="w-full px-3 sm:px-4 lg:px-6 xl:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-[288px_minmax(0,1fr)] gap-6 py-6">
          <Sidebar
            items={items}
            activeId={activeId}
            onSelect={(id) => {
              onSelect(id);
              setSidebarOpen(false);
            }}
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            onLogout={onLogout}
          />

          <main className="min-w-0">{children}</main>
        </div>
      </div>
      <Footer />
    </div>
  );
}



