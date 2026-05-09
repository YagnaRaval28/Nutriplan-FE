"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChefHat,
  LayoutDashboard,
  Utensils,
  BarChart,
  MessageCircle,
  CreditCard,
  Sparkles,
  ClipboardList,
  Users,
  Stethoscope,
  FileText,
  BarChart2,
  Database,
  LogOut,
} from "lucide-react";

import { useAuthStore } from "@/store/auth";
import { cn, getInitials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

const commonLinks: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Food Log", href: "/food-log", icon: Utensils },
  { label: "Reports", href: "/reports", icon: BarChart },
  { label: "Messages", href: "/messages", icon: MessageCircle },
  { label: "Subscriptions", href: "/subscriptions", icon: CreditCard },
];

const roleLinks: Record<string, NavItem[]> = {
  user: [
    { label: "AI Recipes", href: "/ai-recipes", icon: Sparkles },
    { label: "Diet Plan", href: "/diet-plan", icon: ClipboardList },
  ],
  dietician: [
    { label: "My Clients", href: "/clients", icon: Users },
    { label: "Diet Plans", href: "/diet-plans", icon: ClipboardList },
  ],
  doctor: [
    { label: "My Patients", href: "/patients", icon: Stethoscope },
    { label: "Prescriptions", href: "/prescriptions", icon: FileText },
  ],
  admin: [
    { label: "Users", href: "/admin/users", icon: Users },
    { label: "Analytics", href: "/admin/analytics", icon: BarChart2 },
    { label: "Food Database", href: "/admin/food-database", icon: Database },
  ],
};

interface SidebarProps {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export default function Sidebar({ mobileOpen = false, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const role = user?.role ?? "user";
  const extraLinks = roleLinks[role] ?? [];
  const allLinks = [...commonLinks, ...extraLinks];

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard" || pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar panel */}
      <aside
        className={cn(
          "fixed top-0 left-0 z-30 flex h-screen w-64 flex-col bg-white border-r border-gray-100 shadow-sm transition-transform duration-300 ease-in-out",
          // Desktop: always visible
          "lg:translate-x-0",
          // Mobile: slide in/out
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Logo */}
        <div className="flex items-center gap-2.5 px-5 py-5 border-b border-gray-100">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-green-500">
            <ChefHat className="h-5 w-5 text-white" />
          </div>
          <span className="text-[15px] font-bold text-gray-900 tracking-tight">
            NutriPlan <span className="text-green-500">AI</span>
          </span>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-gray-400">
            Menu
          </p>

          {allLinks.map(({ label, href, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={onMobileClose}
                className={cn(
                  "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150",
                  active
                    ? "bg-green-50 text-green-700"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                )}
              >
                <Icon
                  className={cn(
                    "h-4.5 w-4.5 shrink-0 transition-colors",
                    active ? "text-green-600" : "text-gray-400 group-hover:text-gray-600"
                  )}
                  size={18}
                />
                {label}
                {active && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-green-500" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* User section */}
        <div className="border-t border-gray-100 px-3 py-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <Avatar className="h-8 w-8 shrink-0">
              {user?.profile_photo_url && (
                <AvatarImage src={user.profile_photo_url} alt={user.name} />
              )}
              <AvatarFallback className="bg-green-100 text-green-700 text-xs font-semibold">
                {user?.name ? getInitials(user.name) : "?"}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-gray-900">
                {user?.name ?? "User"}
              </p>
              <p className="truncate text-[11px] text-gray-400 capitalize">{role}</p>
            </div>

            <button
              type="button"
              onClick={logout}
              aria-label="Logout"
              className="ml-auto shrink-0 rounded-md p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
