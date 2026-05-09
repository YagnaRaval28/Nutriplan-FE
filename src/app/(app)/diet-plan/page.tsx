"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Salad,
  CalendarDays,
  User,
  ClipboardList,
  MessageCircle,
  Info,
} from "lucide-react";
import Link from "next/link";

import api from "@/lib/api";
import { cn } from "@/lib/utils";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";

// ─── Types ─────────────────────────────────────────────────────────────────────

type MealType = "breakfast" | "lunch" | "dinner" | "snack";

interface DietItem {
  id: string;
  food_name: string;
  quantity: number;
  unit: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
}

interface DietMeal {
  id: string;
  meal_type: MealType;
  day_number: number;
  items: DietItem[];
}

interface DietPlan {
  id: string;
  name: string;
  description: string;
  dietician_name?: string;
  start_date: string;
  end_date: string;
  status: "active" | "inactive" | "completed";
  meals: DietMeal[];
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

const MEAL_TABS: { value: MealType; label: string; emoji: string }[] = [
  { value: "breakfast", label: "Breakfast", emoji: "🌅" },
  { value: "lunch", label: "Lunch", emoji: "☀️" },
  { value: "dinner", label: "Dinner", emoji: "🌙" },
  { value: "snack", label: "Snack", emoji: "🍎" },
];

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function statusColor(status: DietPlan["status"]): string {
  switch (status) {
    case "active":
      return "bg-green-100 text-green-700";
    case "inactive":
      return "bg-gray-100 text-gray-600";
    case "completed":
      return "bg-blue-100 text-blue-700";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

// ─── Sub-components ────────────────────────────────────────────────────────────

function MacroPill({
  label,
  value,
  unit,
  color,
}: {
  label: string;
  value: number;
  unit: string;
  color: string;
}) {
  return (
    <div className={cn("rounded-lg px-2.5 py-1.5 text-center", color)}>
      <p className="text-sm font-bold leading-none">
        {Number.isInteger(value) ? value : value.toFixed(1)}
      </p>
      <p className="text-[10px] mt-0.5 opacity-75">
        {unit} {label}
      </p>
    </div>
  );
}

function FoodItemRow({ item }: { item: DietItem }) {
  return (
    <div className="rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-gray-900">{item.food_name}</p>
          <p className="text-xs text-gray-400 mt-0.5">
            {item.quantity} {item.unit}
          </p>
        </div>
        <Badge className="bg-orange-100 text-orange-700 text-xs shrink-0">
          {item.calories} kcal
        </Badge>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <MacroPill
          label="Protein"
          value={item.protein_g}
          unit="g"
          color="bg-blue-50 text-blue-700"
        />
        <MacroPill
          label="Carbs"
          value={item.carbs_g}
          unit="g"
          color="bg-amber-50 text-amber-700"
        />
        <MacroPill
          label="Fats"
          value={item.fats_g}
          unit="g"
          color="bg-pink-50 text-pink-700"
        />
      </div>
    </div>
  );
}

function MealTabContent({
  plan,
  mealType,
}: {
  plan: DietPlan;
  mealType: MealType;
}) {
  const meals = plan.meals.filter((m) => m.meal_type === mealType);

  if (meals.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        <Salad className="h-10 w-10 text-gray-200" />
        <p className="text-sm text-gray-400">
          No{" "}
          {MEAL_TABS.find((t) => t.value === mealType)?.label.toLowerCase()}{" "}
          items in your plan.
        </p>
      </div>
    );
  }

  // Compute meal-level totals
  const allItems = meals.flatMap((m) => m.items);
  const totals = allItems.reduce(
    (acc, item) => ({
      calories: acc.calories + item.calories,
      protein_g: acc.protein_g + item.protein_g,
      carbs_g: acc.carbs_g + item.carbs_g,
      fats_g: acc.fats_g + item.fats_g,
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fats_g: 0 }
  );

  return (
    <div className="space-y-5">
      {/* Totals summary */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-gray-500">Total:</span>
        <Badge className="bg-orange-100 text-orange-700">
          {Math.round(totals.calories)} kcal
        </Badge>
        <Badge className="bg-blue-100 text-blue-700">
          {totals.protein_g.toFixed(1)}g protein
        </Badge>
        <Badge className="bg-amber-100 text-amber-700">
          {totals.carbs_g.toFixed(1)}g carbs
        </Badge>
        <Badge className="bg-pink-100 text-pink-700">
          {totals.fats_g.toFixed(1)}g fats
        </Badge>
      </div>

      <Separator />

      {/* Items grouped by day */}
      {meals.map((meal) => (
        <div key={meal.id} className="space-y-3">
          {meals.length > 1 && (
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
              Day {meal.day_number}
            </p>
          )}
          {meal.items.length === 0 ? (
            <p className="text-sm text-gray-400 italic">No items added.</p>
          ) : (
            <div className="space-y-2">
              {meal.items.map((item) => (
                <FoodItemRow key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function SkeletonDietPlan() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-36 w-full rounded-xl" />
      <div className="space-y-3">
        <div className="flex gap-2">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-9 w-24 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function DietPlanPage() {
  const [plan, setPlan] = useState<DietPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [noPlan, setNoPlan] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        const res = await api.get<DietPlan>("/diet-plans/mine");
        if (!cancelled) {
          setPlan(res.data);
          setNoPlan(false);
        }
      } catch (err: unknown) {
        if (cancelled) return;
        const status = (err as { response?: { status?: number } })?.response
          ?.status;
        if (status === 404) {
          setNoPlan(true);
        } else {
          toast.error("Failed to load your diet plan");
          setNoPlan(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <SkeletonDietPlan />;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">My Diet Plan</h1>
        <p className="text-sm text-gray-500">
          Your personalised nutrition plan from your dietician
        </p>
      </div>

      {/* ── No plan state ──────────────────────────────────────────────────── */}
      {noPlan || !plan ? (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-4 py-16 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
                <ClipboardList className="h-8 w-8 text-gray-300" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-gray-700">
                  No diet plan assigned yet
                </h3>
                <p className="text-sm text-gray-400 mt-1 max-w-xs">
                  Your dietician hasn&apos;t created a plan for you yet.
                  Reach out to them through messages or request one below.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Request a dietician section */}
          <Card className="border-green-100 bg-green-50">
            <CardContent className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100">
                <MessageCircle className="h-5 w-5 text-green-600" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-green-800">
                  Need a Diet Plan?
                </p>
                <p className="text-xs text-green-700 mt-0.5">
                  Message your dietician directly to request a personalised
                  nutrition plan tailored to your health goals.
                </p>
              </div>
              <Link
                href="/messages"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent bg-green-500 px-2.5 h-8 text-sm font-medium text-white transition-all hover:bg-green-600"
              >
                Message Dietician
              </Link>
            </CardContent>
          </Card>
        </div>
      ) : (
        <>
          {/* ── Plan overview card ─────────────────────────────────────────── */}
          <Card className="border border-gray-100 shadow-sm">
            <CardHeader className="pb-2 pt-5 px-5">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CardTitle className="text-base font-bold text-gray-900">
                      {plan.name}
                    </CardTitle>
                    <Badge
                      className={cn(
                        "capitalize text-xs",
                        statusColor(plan.status)
                      )}
                    >
                      {plan.status}
                    </Badge>
                  </div>
                  {plan.description && (
                    <p className="text-sm text-gray-500 mt-1">
                      {plan.description}
                    </p>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-5 pb-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Dietician */}
                {plan.dietician_name && (
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-50 shrink-0">
                      <User className="h-4 w-4 text-purple-600" />
                    </div>
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-wide text-gray-400">
                        Dietician
                      </p>
                      <p className="text-sm font-medium text-gray-800">
                        {plan.dietician_name}
                      </p>
                    </div>
                  </div>
                )}
                {/* Start date */}
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 shrink-0">
                    <CalendarDays className="h-4 w-4 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-gray-400">
                      Starts
                    </p>
                    <p className="text-sm font-medium text-gray-800">
                      {formatDate(plan.start_date)}
                    </p>
                  </div>
                </div>
                {/* End date */}
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 shrink-0">
                    <CalendarDays className="h-4 w-4 text-rose-500" />
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-gray-400">
                      Ends
                    </p>
                    <p className="text-sm font-medium text-gray-800">
                      {formatDate(plan.end_date)}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ── Meal tabs ──────────────────────────────────────────────────── */}
          <Tabs defaultValue="breakfast">
            <TabsList className="w-full sm:w-auto gap-1">
              {MEAL_TABS.map((tab) => {
                const count = plan.meals.filter(
                  (m) => m.meal_type === tab.value
                ).flatMap((m) => m.items).length;
                return (
                  <TabsTrigger
                    key={tab.value}
                    value={tab.value}
                    className="flex-1 sm:flex-none gap-1.5"
                  >
                    <span>{tab.emoji}</span>
                    {tab.label}
                    {count > 0 && (
                      <Badge className="ml-1 bg-gray-100 text-gray-600 text-[10px] h-4 px-1.5">
                        {count}
                      </Badge>
                    )}
                  </TabsTrigger>
                );
              })}
            </TabsList>

            {MEAL_TABS.map((tab) => (
              <TabsContent key={tab.value} value={tab.value} className="mt-4">
                <Card className="border border-gray-100 shadow-sm">
                  <CardHeader className="pb-2 pt-5 px-5">
                    <CardTitle className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                      <span>{tab.emoji}</span>
                      {tab.label}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-5 pb-5">
                    <MealTabContent plan={plan} mealType={tab.value} />
                  </CardContent>
                </Card>
              </TabsContent>
            ))}
          </Tabs>

          {/* ── Request dietician section ──────────────────────────────────── */}
          <Card className="border-green-100 bg-green-50">
            <CardContent className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100">
                <Info className="h-5 w-5 text-green-600" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-green-800">
                  Questions about your plan?
                </p>
                <p className="text-xs text-green-700 mt-0.5">
                  You can message your dietician directly to discuss your
                  nutrition plan, ask for adjustments, or get guidance.
                </p>
              </div>
              <Link
                href="/messages"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-green-300 bg-background px-2.5 h-8 text-sm font-medium text-green-700 transition-all hover:bg-green-100"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Message Dietician
              </Link>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
