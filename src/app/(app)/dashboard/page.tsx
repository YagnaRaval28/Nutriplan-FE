"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Utensils,
  Sparkles,
  BarChart,
  Droplets,
  Flame,
  Beef,
  Wheat,
  Salad,
  Leaf,
  CalendarDays,
} from "lucide-react";

import api from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { cn } from "@/lib/utils";
import { readSessionCache, writeSessionCache } from "@/lib/view-cache";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";

// ─── Types ───────────────────────────────────────────────────────────────────

interface MacroDetail {
  consumed: number;
  goal: number;
}

interface DashboardData {
  calories_consumed: number;
  calories_goal: number;
  macros: {
    protein: MacroDetail;
    carbs: MacroDetail;
    fats: MacroDetail;
    fiber: MacroDetail;
  };
  water_intake_ml: number;
  meals_logged: number;
}

interface SubscriptionData {
  plan_name: string;
  ai_recipes_remaining: number | null;
  ai_recipes_limit: number | null;
}

interface DashboardCache {
  dashData: DashboardData;
  subData: SubscriptionData;
}

const DASHBOARD_CACHE_KEY = "dashboard-view-cache";
const DASHBOARD_CACHE_TTL_MS = 5 * 60 * 1000;

const DEFAULT_DASHBOARD_DATA: DashboardData = {
  calories_consumed: 0,
  calories_goal: 2000,
  macros: {
    protein: { consumed: 0, goal: 150 },
    carbs: { consumed: 0, goal: 250 },
    fats: { consumed: 0, goal: 65 },
    fiber: { consumed: 0, goal: 30 },
  },
  water_intake_ml: 0,
  meals_logged: 0,
};

const DEFAULT_SUBSCRIPTION_DATA: SubscriptionData = {
  plan_name: "Free",
  ai_recipes_remaining: 0,
  ai_recipes_limit: 0,
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function pct(consumed: number, goal: number): number {
  if (!goal) return 0;
  return Math.min(Math.round((consumed / goal) * 100), 100);
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function CalorieRing({
  consumed,
  goal,
}: {
  consumed: number;
  goal: number;
}) {
  const percentage = pct(consumed, goal);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (circumference * percentage) / 100;

  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div className="relative h-40 w-40">
        <svg className="-rotate-90" width="160" height="160" viewBox="0 0 120 120">
          {/* Background track */}
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="#f0fdf4"
            strokeWidth="10"
          />
          {/* Progress arc */}
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="#22c55e"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: "stroke-dashoffset 0.6s ease" }}
          />
        </svg>

        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <Flame className="h-5 w-5 text-green-500 mb-0.5" />
          <span className="text-2xl font-bold text-gray-900 leading-none">
            {consumed.toLocaleString()}
          </span>
          <span className="text-[11px] text-gray-400">kcal</span>
        </div>
      </div>

      <div className="text-center">
        <p className="text-sm font-medium text-gray-700">
          {percentage}% of daily goal
        </p>
        <p className="text-xs text-gray-400">
          {(goal - consumed).toLocaleString()} kcal remaining
        </p>
      </div>
    </div>
  );
}

interface MacroCardProps {
  label: string;
  consumed: number;
  goal: number;
  unit: string;
  icon: React.ElementType;
  color: string;
  trackColor: string;
}

function MacroCard({
  label,
  consumed,
  goal,
  unit,
  icon: Icon,
  color,
  trackColor,
}: MacroCardProps) {
  const percentage = pct(consumed, goal);

  return (
    <Card className="border border-gray-100 shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg", trackColor)}>
            <Icon className={cn("h-4 w-4", color)} />
          </div>
          <span className="text-xs font-medium text-gray-400">{percentage}%</span>
        </div>

        <p className="text-xs font-medium text-gray-500 mb-1">{label}</p>
        <p className="text-lg font-bold text-gray-900 leading-none mb-3">
          {fmt(consumed)}
          <span className="text-xs font-normal text-gray-400 ml-1">/ {fmt(goal)} {unit}</span>
        </p>

        <Progress
          value={percentage}
          className="h-1.5 bg-gray-100"
          // shadcn Progress uses --primary for the fill; override via style
          style={{ ["--progress-color" as string]: color.replace("text-", "") }}
        />
      </CardContent>
    </Card>
  );
}

function SkeletonDashboard() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-28 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Skeleton className="h-64 rounded-2xl" />
        <div className="lg:col-span-2 grid grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const [initialCache] = useState<DashboardCache | null>(() =>
    readSessionCache<DashboardCache>(DASHBOARD_CACHE_KEY, DASHBOARD_CACHE_TTL_MS)
  );

  const [dashData, setDashData] = useState<DashboardData | null>(
    initialCache?.dashData ?? null
  );
  const [subData, setSubData] = useState<SubscriptionData | null>(
    initialCache?.subData ?? null
  );
  const [loading, setLoading] = useState(!initialCache);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        if (!initialCache) {
          setLoading(true);
        }
        setError(null);

        const [dashRes, subRes] = await Promise.allSettled([
          api.get<DashboardData>("/users/dashboard"),
          api.get<SubscriptionData>("/subscriptions/status"),
        ]);

        if (!cancelled) {
          let nextDashData = initialCache?.dashData ?? null;
          let nextSubData = initialCache?.subData ?? null;

          if (dashRes.status === "fulfilled") {
            nextDashData = dashRes.value.data;
          } else {
            nextDashData = nextDashData ?? DEFAULT_DASHBOARD_DATA;
            if (!initialCache?.dashData) {
              setError("Could not load dashboard data. Showing defaults.");
            }
          }

          if (subRes.status === "fulfilled") {
            nextSubData = subRes.value.data;
          } else {
            nextSubData = nextSubData ?? DEFAULT_SUBSCRIPTION_DATA;
          }

          setDashData(nextDashData);
          setSubData(nextSubData);

          if (
            nextDashData &&
            nextSubData &&
            (dashRes.status === "fulfilled" || subRes.status === "fulfilled")
          ) {
            writeSessionCache(DASHBOARD_CACHE_KEY, {
              dashData: nextDashData,
              subData: nextSubData,
            });
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [initialCache]);

  if (loading && !dashData && !subData) return <SkeletonDashboard />;

  const d = dashData ?? DEFAULT_DASHBOARD_DATA;
  const s = subData ?? DEFAULT_SUBSCRIPTION_DATA;

  const macroConfig: Omit<MacroCardProps, "consumed" | "goal">[] = [
    {
      label: "Protein",
      unit: "g",
      icon: Beef,
      color: "text-blue-600",
      trackColor: "bg-blue-50",
    },
    {
      label: "Carbs",
      unit: "g",
      icon: Wheat,
      color: "text-amber-600",
      trackColor: "bg-amber-50",
    },
    {
      label: "Fats",
      unit: "g",
      icon: Salad,
      color: "text-pink-600",
      trackColor: "bg-pink-50",
    },
    {
      label: "Fiber",
      unit: "g",
      icon: Leaf,
      color: "text-green-600",
      trackColor: "bg-green-50",
    },
  ];

  const macroKeys = ["protein", "carbs", "fats", "fiber"] as const;

  const waterPct = pct(d.water_intake_ml, 2500);
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* Error banner */}
      {error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          {error}
        </div>
      )}

      {/* Welcome card */}
      <Card className="border-0 bg-gradient-to-br from-green-500 to-emerald-600 text-white shadow-md shadow-green-100">
        <CardContent className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-5">
          <div>
            <p className="text-green-100 text-sm font-medium mb-1">Good day,</p>
            <h2 className="text-2xl font-bold">
              {user?.name?.split(" ")[0] ?? "there"} 👋
            </h2>
            <p className="text-green-100 text-sm mt-1 flex items-center gap-1.5">
              <CalendarDays size={13} />
              {today}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-center bg-white/15 rounded-xl px-4 py-3 backdrop-blur-sm">
              <p className="text-2xl font-bold">{d.meals_logged}</p>
              <p className="text-xs text-green-100 mt-0.5">Meals Logged</p>
            </div>

            {/* Subscription badge */}
            <div className="text-center bg-white/15 rounded-xl px-4 py-3 backdrop-blur-sm">
              <Badge className="mb-1 bg-white/20 text-white border-0 text-[10px] uppercase tracking-wide hover:bg-white/30">
                {s.plan_name}
              </Badge>
              <p className="text-sm font-bold">{s.ai_recipes_remaining ?? "Unlimited"}</p>
              <p className="text-xs text-green-100">AI Recipes Left</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Calorie ring + Macros */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Calorie ring */}
        <Card className="border border-gray-100 shadow-sm">
          <CardHeader className="pb-2 pt-5 px-5">
            <CardTitle className="text-sm font-semibold text-gray-700">
              Calories Today
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-center pb-6 pt-2">
            <CalorieRing
              consumed={d.calories_consumed}
              goal={d.calories_goal}
            />
          </CardContent>
        </Card>

        {/* Macro grid */}
        <div className="lg:col-span-2 grid grid-cols-2 gap-4 content-start">
          {macroKeys.map((key, i) => {
            const cfg = macroConfig[i];
            const macro = d.macros[key];
            return (
              <MacroCard
                key={key}
                label={cfg.label}
                consumed={macro.consumed}
                goal={macro.goal}
                unit={cfg.unit}
                icon={cfg.icon}
                color={cfg.color}
                trackColor={cfg.trackColor}
              />
            );
          })}
        </div>
      </div>

      {/* Water intake */}
      <Card className="border border-gray-100 shadow-sm">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50">
                <Droplets className="h-4 w-4 text-sky-500" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-800">Water Intake</p>
                <p className="text-xs text-gray-400">Daily goal: 2,500 ml</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-gray-900">
                {d.water_intake_ml.toLocaleString()}
                <span className="text-xs font-normal text-gray-400 ml-1">ml</span>
              </p>
              <p className="text-xs text-gray-400">{waterPct}% of goal</p>
            </div>
          </div>

          <Progress value={waterPct} className="h-2.5 bg-sky-50 [&>div]:bg-sky-400" />

          <div className="mt-2 flex justify-between text-[11px] text-gray-400">
            <span>0 ml</span>
            <span>2,500 ml</span>
          </div>
        </CardContent>
      </Card>

      {/* Quick actions */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Quick Actions</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Link href="/food-log" className="block">
            <Card className="group cursor-pointer border border-gray-100 shadow-sm transition-all hover:border-green-200 hover:shadow-md">
              <CardContent className="flex items-center gap-3 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 transition-colors group-hover:bg-green-100">
                  <Utensils className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900">Log Food</p>
                  <p className="text-xs text-gray-400">Track your meals</p>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/ai-recipes" className="block">
            <Card className="group cursor-pointer border border-gray-100 shadow-sm transition-all hover:border-purple-200 hover:shadow-md">
              <CardContent className="flex items-center gap-3 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 transition-colors group-hover:bg-purple-100">
                  <Sparkles className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900">Generate Recipe</p>
                  <p className="text-xs text-gray-400">
                    {s.ai_recipes_remaining ?? "Unlimited"} remaining
                  </p>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/reports" className="block">
            <Card className="group cursor-pointer border border-gray-100 shadow-sm transition-all hover:border-blue-200 hover:shadow-md">
              <CardContent className="flex items-center gap-3 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 transition-colors group-hover:bg-blue-100">
                  <BarChart className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900">View Report</p>
                  <p className="text-xs text-gray-400">Weekly analytics</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        </div>
      </div>
    </div>
  );
}
