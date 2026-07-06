"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { useAuthStore } from "@/store/auth";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";

function hasAuthStoreHydrated() {
  return useAuthStore.persist?.hasHydrated?.() ?? false;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Track whether Zustand persist has finished loading from localStorage.
  // Starts false (first paint), flips true once storage is read.
  const [hydrated, setHydrated] = useState(false);
  const redirectedRef = useRef(false);

  // Subscribe to hydration completion
  useEffect(() => {
    if (hasAuthStoreHydrated()) {
      setHydrated(true);
      return;
    }
    const unsub = useAuthStore.persist?.onFinishHydration?.(() => setHydrated(true));
    if (!unsub) {
      setHydrated(true);
      return;
    }
    return unsub;
  }, []);

  // Once hydrated, redirect to login if not authenticated
  useEffect(() => {
    if (!hydrated || redirectedRef.current) return;
    const { user: u, accessToken: a } = useAuthStore.getState();
    if (!u || !a) {
      redirectedRef.current = true;
      router.replace("/login");
    }
  }, [hydrated, router]);

  // Before hydration: render the shell instantly with a loading bar in content.
  // This removes the blank-screen flash that happened while Zustand rehydrated.
  if (!hydrated) {
    return (
      <div className="flex h-screen overflow-hidden bg-gray-50">
        <Sidebar mobileOpen={false} onMobileClose={() => {}} />
        <div className="flex flex-1 flex-col overflow-hidden lg:pl-64">
          <Header onMenuClick={() => {}} />
          <main className="flex-1 overflow-y-auto">
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
              <div className="h-1 w-full overflow-hidden rounded-full bg-gray-100">
                <div className="h-full w-1/2 animate-pulse bg-green-400 rounded-full" />
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // Hydrated but not logged in — redirect is firing, render nothing
  if (!user || !accessToken) {
    return null;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />

      <div className="flex flex-1 flex-col overflow-hidden lg:pl-64">
        <Header onMenuClick={() => setMobileOpen((v) => !v)} />

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
