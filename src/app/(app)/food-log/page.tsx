"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Search,
  Trash2,
  Plus,
  Droplets,
  Flame,
  Loader2,
  X,
} from "lucide-react";

import api from "@/lib/api";
import { cn } from "@/lib/utils";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";

// ─── Types ────────────────────────────────────────────────────────────────────

interface MacroGoals {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  water_ml: number;
}

interface FoodSearchResult {
  id: string;
  name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  serving_size: number;
  unit: string;
}

interface FoodLogEntry {
  id: string;
  food_item_id: string;
  food_name: string;
  quantity: number;
  unit: string;
  meal_type: "breakfast" | "lunch" | "dinner" | "snack";
  calories_consumed: number;
  protein_consumed_g: number;
  carbs_consumed_g: number;
  fats_consumed_g: number;
  logged_at: string;
}

interface DailyTotals {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
}

interface WaterLog {
  total_ml: number;
  goal_ml?: number;
}

type MealType = "breakfast" | "lunch" | "dinner" | "snack";

const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

const MEAL_COLORS: Record<MealType, string> = {
  breakfast: "bg-amber-100 text-amber-700",
  lunch: "bg-green-100 text-green-700",
  dinner: "bg-blue-100 text-blue-700",
  snack: "bg-purple-100 text-purple-700",
};

// ─── Zod schema ───────────────────────────────────────────────────────────────

const logFoodSchema = z.object({
  quantity: z.coerce.number().positive("Quantity must be positive"),
  unit: z.enum(["g", "ml", "serving"]),
  meal_type: z.enum(["breakfast", "lunch", "dinner", "snack"]),
});

type LogFoodForm = z.infer<typeof logFoodSchema>;

const waterSchema = z.object({
  amount_ml: z.coerce.number().positive("Amount must be positive").max(5000),
});

type WaterForm = z.infer<typeof waterSchema>;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pct(consumed: number, goal: number) {
  if (!goal) return 0;
  return Math.min(Math.round((consumed / goal) * 100), 100);
}

function todayDate() {
  return new Date().toISOString().split("T")[0];
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ─── MacroProgress ────────────────────────────────────────────────────────────

function MacroProgressBar({
  label,
  consumed,
  goal,
  unit,
  barClass,
}: {
  label: string;
  consumed: number;
  goal: number;
  unit: string;
  barClass: string;
}) {
  const p = pct(consumed, goal);
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs font-medium text-gray-600">
        <span>{label}</span>
        <span>
          {Math.round(consumed)}
          <span className="text-gray-400">
            {" "}
            / {goal}
            {unit}
          </span>
        </span>
      </div>
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-gray-100">
        <div
          className={cn("h-full rounded-full transition-all", barClass)}
          style={{ width: `${p}%` }}
        />
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function FoodLogPage() {
  const today = todayDate();

  // Search state
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FoodSearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  // Selected food for modal
  const [selectedFood, setSelectedFood] = useState<FoodSearchResult | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Food logs
  const [foodLogs, setFoodLogs] = useState<FoodLogEntry[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);

  // Daily totals
  const [totals, setTotals] = useState<DailyTotals>({
    calories: 0,
    protein_g: 0,
    carbs_g: 0,
    fats_g: 0,
  });

  // Goals from health profile (fallback to sensible defaults)
  const [goals, setGoals] = useState<MacroGoals>({
    calories: 2000,
    protein_g: 150,
    carbs_g: 250,
    fats_g: 65,
    water_ml: 2500,
  });

  // Water
  const [waterLog, setWaterLog] = useState<WaterLog>({ total_ml: 0, goal_ml: 2500 });
  const [waterSubmitting, setWaterSubmitting] = useState(false);

  // ── Forms ──────────────────────────────────────────────────────────────────

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset: resetLogForm,
    formState: { errors },
  } = useForm<LogFoodForm>({
    resolver: zodResolver(logFoodSchema) as Resolver<LogFoodForm>,
    defaultValues: { unit: "g", meal_type: "breakfast" },
  });

  const watchUnit = watch("unit");
  const watchMeal = watch("meal_type");

  const {
    register: registerWater,
    handleSubmit: handleSubmitWater,
    reset: resetWater,
    formState: { errors: waterErrors },
  } = useForm<WaterForm>({
    resolver: zodResolver(waterSchema) as Resolver<WaterForm>,
    defaultValues: { amount_ml: 250 },
  });

  // ── Data fetching ──────────────────────────────────────────────────────────

  // Fetch personalized goals from dashboard (always succeeds, uses health profile internally)
  useEffect(() => {
    api.get<{
      calories_goal: number;
      macros: {
        protein: { goal: number };
        carbs: { goal: number };
        fats: { goal: number };
      };
    }>("/users/dashboard").then(({ data }) => {
      setGoals({
        calories: data.calories_goal ?? 2000,
        protein_g: data.macros?.protein?.goal ?? 150,
        carbs_g: data.macros?.carbs?.goal ?? 250,
        fats_g: data.macros?.fats?.goal ?? 65,
        water_ml: 2500,
      });
    }).catch(() => { /* keep defaults */ });
  }, []);

  const fetchLogs = useCallback(async () => {
    try {
      setLogsLoading(true);
      const [logsRes, waterRes] = await Promise.allSettled([
        api.get<{ logs: FoodLogEntry[]; daily_totals: DailyTotals }>(
          `/food-logs?date=${today}`
        ),
        api.get<{ total_ml: number }>("/food-logs/water/today"),
      ]);

      if (logsRes.status === "fulfilled") {
        setFoodLogs(logsRes.value.data.logs ?? []);
        if (logsRes.value.data.daily_totals) {
          setTotals(logsRes.value.data.daily_totals);
        }
      }
      if (waterRes.status === "fulfilled") {
        setWaterLog((prev) => ({ ...prev, total_ml: waterRes.value.data.total_ml }));
      }
    } catch {
      // silently ignore — UI still shows empty state
    } finally {
      setLogsLoading(false);
    }
  }, [today]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  // ── Search with debounce ───────────────────────────────────────────────────

  const handleSearch = useCallback((value: string) => {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!value.trim()) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      try {
        setSearchLoading(true);
        const res = await api.get<{ results: FoodSearchResult[] }>(
          `/foods/search?q=${encodeURIComponent(value.trim())}&limit=10`
        );
        setSearchResults(res.data.results ?? []);
        setShowDropdown(true);
      } catch (err: unknown) {
        setSearchResults([]);
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status && status !== 401) {
          toast.error("Food search failed. Please try again.");
        }
      } finally {
        setSearchLoading(false);
      }
    }, 350);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function onOutsideClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", onOutsideClick);
    return () => document.removeEventListener("mousedown", onOutsideClick);
  }, []);

  // ── Food item selected from dropdown ──────────────────────────────────────

  function handleSelectFood(food: FoodSearchResult) {
    setSelectedFood(food);
    setShowDropdown(false);
    setQuery(food.name);
    resetLogForm({ unit: "g", meal_type: "breakfast", quantity: undefined as unknown as number });
    setDialogOpen(true);
  }

  // ── Log food submission ────────────────────────────────────────────────────

  async function onLogFood(data: LogFoodForm) {
    if (!selectedFood) return;
    try {
      setSubmitting(true);
      await api.post("/food-logs", {
        food_item_id: selectedFood.id,
        quantity: data.quantity,
        unit: data.unit,
        meal_type: data.meal_type,
      });
      toast.success(`Logged ${selectedFood.name} successfully`);
      setDialogOpen(false);
      setQuery("");
      setSelectedFood(null);
      await fetchLogs();
    } catch (err: unknown) {
      const errData = (err as { response?: { data?: { detail?: string | { msg: string }[] } } })?.response?.data;
      const detail = errData?.detail;
      const msg = typeof detail === "string" ? detail : Array.isArray(detail) ? detail[0]?.msg : "Failed to log food";
      toast.error(msg ?? "Failed to log food");
    } finally {
      setSubmitting(false);
    }
  }

  // ── Delete food log ────────────────────────────────────────────────────────

  async function handleDeleteLog(logId: string) {
    try {
      await api.delete(`/food-logs/${logId}`);
      toast.success("Food log deleted");
      await fetchLogs();
    } catch {
      toast.error("Failed to delete log");
    }
  }

  // ── Log water ─────────────────────────────────────────────────────────────

  async function onLogWater(data: WaterForm) {
    try {
      setWaterSubmitting(true);
      await api.post("/food-logs/water", { amount_ml: data.amount_ml });
      toast.success(`Logged ${data.amount_ml} ml of water`);
      resetWater({ amount_ml: 250 });
      const waterRes = await api.get<{ total_ml: number }>("/food-logs/water/today");
      setWaterLog((prev) => ({ ...prev, total_ml: waterRes.data.total_ml }));
    } catch {
      toast.error("Failed to log water");
    } finally {
      setWaterSubmitting(false);
    }
  }

  // ── Group logs by meal type ────────────────────────────────────────────────

  const grouped = MEAL_TYPES.reduce<Record<MealType, FoodLogEntry[]>>(
    (acc, m) => {
      acc[m] = foodLogs.filter((l) => l.meal_type === m);
      return acc;
    },
    { breakfast: [], lunch: [], dinner: [], snack: [] }
  );

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">Food Log</h1>
        <p className="text-sm text-gray-500">
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </p>
      </div>

      {/* Search */}
      <Card className="overflow-visible">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-gray-700">
            Search &amp; Log Food
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-visible">
          <div className="relative" ref={searchRef}>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
              <Input
                className="pl-9 pr-9"
                placeholder="Search food (e.g. rice, chicken, banana)…"
                value={query}
                onChange={(e) => handleSearch(e.target.value)}
                onFocus={() => searchResults.length > 0 && setShowDropdown(true)}
              />
              {query && (
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  onClick={() => {
                    setQuery("");
                    setSearchResults([]);
                    setShowDropdown(false);
                  }}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Dropdown */}
            {showDropdown && (
              <div className="absolute z-50 mt-1 w-full rounded-xl border border-gray-200 bg-white shadow-lg overflow-hidden">
                {searchLoading ? (
                  <div className="flex items-center justify-center gap-2 py-4 text-sm text-gray-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Searching…
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="py-4 text-center text-sm text-gray-400">
                    No foods found
                  </div>
                ) : (
                  <ul>
                    {searchResults.map((food, i) => (
                      <li key={food.id}>
                        <button
                          type="button"
                          className="w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors flex items-center justify-between gap-3"
                          onClick={() => handleSelectFood(food)}
                        >
                          <span className="text-sm font-medium text-gray-800">
                            {food.name}
                          </span>
                          <span className="text-xs text-gray-400 shrink-0">
                            {food.calories} kcal / {food.serving_size}{food.unit}
                          </span>
                        </button>
                        {i < searchResults.length - 1 && (
                          <Separator />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Today's logs */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-gray-700">
            Today&apos;s Meals
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {logsLoading ? (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-gray-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading logs…
            </div>
          ) : foodLogs.length === 0 ? (
            <div className="py-8 text-center text-sm text-gray-400">
              No foods logged today. Search above to add your first meal.
            </div>
          ) : (
            MEAL_TYPES.map((meal) => {
              const entries = grouped[meal];
              if (entries.length === 0) return null;
              return (
                <div key={meal}>
                  <div className="mb-2 flex items-center gap-2">
                    <Badge className={cn("capitalize", MEAL_COLORS[meal])}>
                      {capitalize(meal)}
                    </Badge>
                    <span className="text-xs text-gray-400">
                      {entries.reduce((s, e) => s + e.calories_consumed, 0).toFixed(0)} kcal
                    </span>
                  </div>
                  <div className="space-y-2">
                    {entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-800 truncate">
                            {entry.food_name}
                          </p>
                          <p className="text-xs text-gray-400">
                            {entry.quantity}
                            {entry.unit} &bull; {Math.round(entry.calories_consumed)}{" "}
                            kcal &bull; P:{Math.round(entry.protein_consumed_g)}g C:
                            {Math.round(entry.carbs_consumed_g)}g F:
                            {Math.round(entry.fats_consumed_g)}g
                          </p>
                        </div>
                        <button
                          type="button"
                          className="ml-3 shrink-0 rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors"
                          onClick={() => handleDeleteLog(entry.id)}
                          aria-label="Delete log entry"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Daily totals progress */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-orange-500" />
            <CardTitle className="text-sm font-semibold text-gray-700">
              Daily Totals
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <MacroProgressBar
            label="Calories"
            consumed={totals.calories}
            goal={goals.calories}
            unit=" kcal"
            barClass="bg-orange-400"
          />
          <MacroProgressBar
            label="Protein"
            consumed={totals.protein_g}
            goal={goals.protein_g}
            unit="g"
            barClass="bg-blue-400"
          />
          <MacroProgressBar
            label="Carbohydrates"
            consumed={totals.carbs_g}
            goal={goals.carbs_g}
            unit="g"
            barClass="bg-amber-400"
          />
          <MacroProgressBar
            label="Fats"
            consumed={totals.fats_g}
            goal={goals.fats_g}
            unit="g"
            barClass="bg-pink-400"
          />
        </CardContent>
      </Card>

      {/* Water logging */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Droplets className="h-4 w-4 text-sky-500" />
            <CardTitle className="text-sm font-semibold text-gray-700">
              Water Intake
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Water progress */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-medium text-gray-600">
              <span>Today&apos;s water</span>
              <span>
                {waterLog.total_ml} ml
                <span className="text-gray-400"> / {waterLog.goal_ml} ml</span>
              </span>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-sky-50">
              <div
                className="h-full rounded-full bg-sky-400 transition-all"
                style={{
                  width: `${pct(waterLog.total_ml, waterLog.goal_ml ?? goals.water_ml)}%`,
                }}
              />
            </div>
          </div>

          {/* Water form */}
          <form
            onSubmit={handleSubmitWater(onLogWater)}
            className="flex items-start gap-2"
          >
            <div className="flex-1 space-y-1">
              <Input
                type="number"
                placeholder="Amount in ml (e.g. 250)"
                {...registerWater("amount_ml")}
                min={1}
                max={5000}
              />
              {waterErrors.amount_ml && (
                <p className="text-xs text-red-500">
                  {waterErrors.amount_ml.message}
                </p>
              )}
            </div>
            <Button type="submit" disabled={waterSubmitting} className="shrink-0">
              {waterSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Log Water
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Log Food Modal */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Log Food</DialogTitle>
          </DialogHeader>

          {selectedFood && (
            <div className="rounded-lg bg-gray-50 border border-gray-100 px-3 py-2 mb-2">
              <p className="text-sm font-semibold text-gray-800">
                {selectedFood.name}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                {selectedFood.calories} kcal · P:{selectedFood.protein_g}g · C:
                {selectedFood.carbs_g}g · F:{selectedFood.fats_g}g
                <span className="text-gray-400"> per {selectedFood.serving_size}{selectedFood.unit}</span>
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit(onLogFood)} className="space-y-4">
            {/* Quantity */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-600">
                Quantity
              </label>
              <Input
                type="number"
                placeholder="e.g. 150"
                step="0.1"
                min="0.1"
                {...register("quantity")}
              />
              {errors.quantity && (
                <p className="text-xs text-red-500">{errors.quantity.message}</p>
              )}
            </div>

            {/* Unit */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-600">Unit</label>
              <Select
                value={watchUnit}
                onValueChange={(v) =>
                  setValue("unit", v as LogFoodForm["unit"])
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select unit" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="g">grams (g)</SelectItem>
                  <SelectItem value="ml">millilitres (ml)</SelectItem>
                  <SelectItem value="serving">serving</SelectItem>
                </SelectContent>
              </Select>
              {errors.unit && (
                <p className="text-xs text-red-500">{errors.unit.message}</p>
              )}
            </div>

            {/* Meal type */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-600">
                Meal Type
              </label>
              <Select
                value={watchMeal}
                onValueChange={(v) =>
                  setValue("meal_type", v as LogFoodForm["meal_type"])
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select meal" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="breakfast">Breakfast</SelectItem>
                  <SelectItem value="lunch">Lunch</SelectItem>
                  <SelectItem value="dinner">Dinner</SelectItem>
                  <SelectItem value="snack">Snack</SelectItem>
                </SelectContent>
              </Select>
              {errors.meal_type && (
                <p className="text-xs text-red-500">
                  {errors.meal_type.message}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Log Food"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
