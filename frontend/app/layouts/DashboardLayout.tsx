import { useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import {
  LayoutDashboard,
  FileText,
  Settings,
  Users,
  Search,
  LogOut,
  Menu,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLogout, useMe } from "@/features/auth/hooks";
import { useAuthStore } from "@/features/auth/store";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  badge?: number;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", to: "/", icon: <LayoutDashboard size={18} /> },
  { label: "Factures", to: "/invoice", icon: <FileText size={18} /> },
  { label: "Config", to: "/config", icon: <Settings size={18} /> },
  { label: "Users", to: "/users", icon: <Users size={18} /> },
];

function NavLinks({
  collapsed,
  items,
  onNavigate,
}: {
  collapsed: boolean;
  items: NavItem[];
  onNavigate?: () => void;
}) {
  const location = useLocation();
  const isActive = (to: string) =>
    to === "/" ? location.pathname === "/" : location.pathname.startsWith(to);

  return (
    <TooltipProvider delayDuration={0}>
      <nav className="flex flex-col gap-0.5 px-2">
        {items.map((item) => (
          <Tooltip key={item.to}>
            <TooltipTrigger asChild>
              <Link
                to={item.to}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium",
                  "transition-all duration-150 relative",
                  isActive(item.to)
                    ? "bg-[#0f7a8a]/20 text-[#0f7a8a]"
                    : "text-white/60 hover:bg-white/5 hover:text-white",
                )}
              >
                <span className="flex-shrink-0">{item.icon}</span>

                {/* Label */}
                <span
                  className={cn(
                    "truncate whitespace-nowrap transition-all duration-300 overflow-hidden",
                    collapsed ? "w-0 opacity-0" : "w-auto opacity-100",
                  )}
                >
                  {item.label}
                </span>

                {/* Badge */}
                {item.badge && !collapsed && (
                  <Badge
                    className="ml-auto bg-[#0f7a8a] hover:bg-[#0f7a8a] text-white
                    text-[10px] h-5 w-5 p-0 flex items-center justify-center rounded-full"
                  >
                    {item.badge}
                  </Badge>
                )}
                {item.badge && collapsed && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#0f7a8a] rounded-full" />
                )}
              </Link>
            </TooltipTrigger>
            {collapsed && (
              <TooltipContent
                side="right"
                className="bg-gray-900 text-white border-white/10"
              >
                {item.label}
              </TooltipContent>
            )}
          </Tooltip>
        ))}
      </nav>
    </TooltipProvider>
  );
}

function SidebarInner({
  collapsed,
  items,
  setCollapsed,
  onNavigate,
  showCollapseBtn = true,
}: {
  collapsed: boolean;
  items: NavItem[];
  setCollapsed?: (v: boolean) => void;
  onNavigate?: () => void;
  showCollapseBtn?: boolean;
}) {
  return (
    <div className="flex flex-col h-full bg-[#0c2234] text-white overflow-hidden">
      {/* Logo */}
      <div
        className={cn(
          "flex items-center gap-3 border-b border-white/10 h-[60px] flex-shrink-0",
          collapsed ? "justify-center px-0" : "px-4",
        )}
      >
        <div className="w-8 h-8 rounded-lg bg-[#0f7a8a] flex items-center justify-center flex-shrink-0">
          <svg width="16" height="16" viewBox="0 0 28 28" fill="none">
            <rect
              x="2"
              y="2"
              width="10"
              height="10"
              rx="2"
              fill="white"
              opacity=".9"
            />
            <rect
              x="16"
              y="2"
              width="10"
              height="10"
              rx="2"
              fill="white"
              opacity=".5"
            />
            <rect
              x="2"
              y="16"
              width="10"
              height="10"
              rx="2"
              fill="white"
              opacity=".5"
            />
            <rect
              x="16"
              y="16"
              width="10"
              height="10"
              rx="2"
              fill="white"
              opacity=".25"
            />
          </svg>
        </div>
        <div
          className={cn(
            "leading-tight overflow-hidden transition-all duration-300",
            collapsed ? "w-0 opacity-0" : "w-auto opacity-100",
          )}
        >
          <div className="text-sm font-black tracking-wide whitespace-nowrap">
            AJIM JERBA
          </div>
          <div className="text-[10px] text-white/40 whitespace-nowrap">
            NEGOCE
          </div>
        </div>
      </div>

      {/* Nav */}
      <ScrollArea className="flex-1 py-4">
        <NavLinks collapsed={collapsed} items={items} onNavigate={onNavigate} />
      </ScrollArea>

      {/* Collapse button */}
      {showCollapseBtn && setCollapsed && (
        <div className="p-3 border-t border-white/10 flex-shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCollapsed(!collapsed)}
            className={cn(
              "w-full text-white/40 hover:text-white hover:bg-white/5 gap-2 text-xs",
              collapsed ? "justify-center px-0" : "justify-start px-2",
            )}
          >
            {collapsed ? (
              <ChevronRight size={15} />
            ) : (
              <>
                <ChevronLeft size={15} />
                <span>Réduire</span>
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}

export default function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  useMe({ include_roles: true });
  const user = useAuthStore((state) => state.user);
  const logout = useLogout(() => navigate("/auth/login"));

  const userRecord = user as Record<string, unknown> | null;
  const roleNames = (() => {
    if (!userRecord) return [] as string[];

    const names: string[] = [];
    const rolesValue = userRecord.roles;

    if (Array.isArray(rolesValue)) {
      for (const role of rolesValue) {
        if (typeof role === "string") {
          names.push(role);
          continue;
        }

        if (role && typeof role === "object") {
          const name = (role as Record<string, unknown>).name;
          if (typeof name === "string") names.push(name);
        }
      }
    }

    const roleValue = userRecord.role;
    if (typeof roleValue === "string") {
      names.push(roleValue);
    } else if (roleValue && typeof roleValue === "object") {
      const roleName = (roleValue as Record<string, unknown>).name;
      if (typeof roleName === "string") names.push(roleName);
    }

    return names;
  })();

  const isSuperAdmin = roleNames.includes("super_admin");
  const navItems = isSuperAdmin
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.to !== "/config" && item.to !== "/users");

  const displayName = user?.full_name || user?.email || "Unknown User";
  const displayRole = roleNames[0] || "User";
  const initials =
    displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U";

  return (
    <div className="flex h-screen bg-gray-100 overflow-hidden">
      {/* Desktop sidebar */}
      <div
        className={cn(
          "hidden md:flex flex-shrink-0 h-full transition-all duration-300 ease-in-out",
          collapsed ? "w-[68px]" : "w-[220px]",
        )}
      >
        <div
          className={cn(
            "h-full transition-all duration-300 ease-in-out",
            collapsed ? "w-[68px]" : "w-[220px]",
          )}
        >
          <SidebarInner
            collapsed={collapsed}
            items={navItems}
            setCollapsed={setCollapsed}
            showCollapseBtn
          />
        </div>
      </div>

      {/* Main */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Topbar */}
        <header
          className="flex items-center justify-between px-4 bg-white
          border-b border-gray-200 gap-3 flex-shrink-0 h-[60px]"
        >
          <div className="flex items-center gap-3">
            {/* Mobile sheet */}
            <Sheet>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden text-gray-500"
                >
                  <Menu size={20} />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-[220px]">
                <SidebarInner
                  collapsed={false}
                  items={navItems}
                  showCollapseBtn={false}
                />
              </SheetContent>
            </Sheet>

            {/* Search */}
            <div className="relative hidden sm:block">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <Input
                placeholder="Rechercher…"
                className="pl-9 w-52 h-8 bg-gray-100 border-0
                  focus-visible:ring-1 focus-visible:ring-[#0f7a8a]/40
                  focus-visible:bg-white text-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* User dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="flex items-center gap-2 h-9 px-2 hover:bg-gray-100"
                >
                  <Avatar className="h-7 w-7">
                    <AvatarFallback className="bg-[#0f7a8a] text-white text-[11px] font-black">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden sm:block text-left leading-tight">
                    <div className="text-xs font-bold text-gray-800">
                      {displayName}
                    </div>
                    <div className="text-[10px] text-gray-400">
                      {displayRole}
                    </div>
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel className="text-xs text-gray-500">
                  Mon compte
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/profile">Profil</Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-red-500 focus:text-red-500"
                  onClick={() => logout.mutate()}
                  disabled={logout.isPending}
                >
                  <LogOut size={14} className="mr-2" />
                  Déconnexion
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
