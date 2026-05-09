"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Bell, ChevronDown, LogOut, Settings, User } from "lucide-react";

import { useAuthStore } from "@/store/auth";
import { cn, getInitials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** Derive a human-readable page title from the current pathname. */
function getPageTitle(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return "Dashboard";

  const last = segments[segments.length - 1];

  const titles: Record<string, string> = {
    dashboard: "Dashboard",
    "food-log": "Food Log",
    reports: "Reports",
    messages: "Messages",
    subscriptions: "Subscriptions",
    "ai-recipes": "AI Recipes",
    "diet-plan": "Diet Plan",
    "diet-plans": "Diet Plans",
    clients: "My Clients",
    patients: "My Patients",
    prescriptions: "Prescriptions",
    users: "Users",
    analytics: "Analytics",
    "food-database": "Food Database",
    profile: "My Profile",
    settings: "Settings",
    admin: "Admin",
  };

  return (
    titles[last] ??
    last
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ")
  );
}

interface HeaderProps {
  onMenuClick?: () => void;
}

export default function Header({ onMenuClick }: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();

  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const pageTitle = getPageTitle(pathname);

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-gray-100 bg-white px-4 sm:px-6">
      {/* Left — hamburger (mobile) + page title */}
      <div className="flex items-center gap-3">
        {/* Hamburger — visible only on mobile */}
        <button
          type="button"
          aria-label="Open menu"
          onClick={onMenuClick}
          className="lg:hidden -ml-1 flex h-9 w-9 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-gray-100"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <div>
          <h1 className="text-[15px] font-bold text-gray-900">{pageTitle}</h1>
          <p className="hidden text-[11px] text-gray-400 sm:block">
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
      </div>

      {/* Right — notifications + user dropdown */}
      <div className="flex items-center gap-2">
        {/* Notification bell */}
        <button
          type="button"
          aria-label="Notifications"
          className="relative flex h-9 w-9 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-gray-100"
        >
          <Bell size={18} />
          {/* Static unread indicator */}
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-green-500 ring-2 ring-white" />
        </button>

        {/* User dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger>
            <button
              type="button"
              className={cn(
                "flex h-9 items-center gap-2 rounded-lg px-2 text-sm font-medium text-gray-700",
                "hover:bg-gray-100 outline-none"
              )}
            >
              <Avatar className="h-7 w-7 shrink-0">
                {user?.profile_photo_url && (
                  <AvatarImage src={user.profile_photo_url} alt={user.name} />
                )}
                <AvatarFallback className="bg-green-100 text-green-700 text-[10px] font-bold">
                  {user?.name ? getInitials(user.name) : "?"}
                </AvatarFallback>
              </Avatar>
              <span className="hidden max-w-[120px] truncate sm:block">
                {user?.name ?? "Account"}
              </span>
              <ChevronDown size={14} className="text-gray-400" />
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel className="flex flex-col pb-1">
              <span className="font-semibold text-gray-900 truncate">
                {user?.name ?? "User"}
              </span>
              <span className="text-xs font-normal text-gray-400 truncate">
                {user?.email ?? ""}
              </span>
            </DropdownMenuLabel>

            <DropdownMenuSeparator />

            <DropdownMenuItem onClick={() => router.push("/profile")} className="flex cursor-pointer items-center gap-2">
              <User size={14} className="text-gray-400" />
              Profile
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => router.push("/settings")} className="flex cursor-pointer items-center gap-2">
              <Settings size={14} className="text-gray-400" />
              Settings
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              className="flex cursor-pointer items-center gap-2 text-red-600 focus:bg-red-50 focus:text-red-600"
              onClick={handleLogout}
            >
              <LogOut size={14} />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
