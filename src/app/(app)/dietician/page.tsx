"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  Users,
  ClipboardList,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Search,
  UserCheck,
} from "lucide-react";

import api from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { cn, formatDate, MEAL_TYPES } from "@/lib/utils";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ClientSummary {
  user_id: string;
  name: string;
  email: string;
  active_plan: string | null;
  last_log_date: string | null;
}

interface DailyCalorieLog {
  date: string;
  calories: number;
}

interface ClientProgressResponse {
  user_id: string;
  weekly_logs: DailyCalorieLog[];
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

// ─── Zod Schema ───────────────────────────────────────────────────────────────

const DAY_OPTIONS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

const mealItemSchema = z.object({
  food_id: z.string().min(1, "Select a food"),
  food_name: z.string().min(1),
  meal_type: z.string().min(1, "Select meal type"),
  day_of_week: z.string().min(1, "Select day"),
  quantity: z
    .string()
    .min(1, "Required")
    .refine((v) => Number(v) > 0, "Must be > 0"),
  unit: z.string().min(1, "Required"),
});

const dietPlanSchema = z.object({
  assigned_to_user_id: z.string().min(1, "User ID is required"),
  plan_name: z.string().min(2, "Plan name is required"),
  notes: z.string().optional(),
  health_goal: z.string().optional(),
  start_date: z.string().min(1, "Start date is required"),
  end_date: z.string().min(1, "End date is required"),
  meals: z.array(mealItemSchema).min(1, "Add at least one meal item"),
});

type DietPlanFormValues = z.infer<typeof dietPlanSchema>;

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: "bg-green-100 text-green-700",
    expired: "bg-gray-100 text-gray-600",
    upcoming: "bg-blue-100 text-blue-700",
  };
  return (
    <Badge className={cn("capitalize", map[status] ?? "bg-yellow-100 text-yellow-700")}>
      {status}
    </Badge>
  );
}

// ─── Progress Chart ───────────────────────────────────────────────────────────

function ProgressChart({ userId }: { userId: string }) {
  const [data, setData] = useState<DailyCalorieLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const { data: res } = await api.get<ClientProgressResponse>(
          `/diet-plans/dietician/clients/${userId}/progress`
        );
        setData(res?.weekly_logs ?? []);
      } catch {
        setData([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [userId]);

  if (loading)
    return (
      <div className="mt-4">
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
    );

  if (data.length === 0)
    return (
      <p className="mt-4 text-center text-sm text-muted-foreground py-6">
        No progress data available yet.
      </p>
    );

  return (
    <div className="mt-4">
      <h4 className="mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
        Last 7 Days — Calorie Intake
      </h4>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) =>
              new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric" })
            }
          />
          <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
          <Tooltip
            contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e5e7eb" }}
            labelFormatter={(v) =>
              new Date(v).toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
              })
            }
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line
            type="monotone"
            dataKey="calories"
            name="Calories"
            stroke="#22c55e"
            strokeWidth={2}
            dot={{ r: 4 }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Food Search Combobox ─────────────────────────────────────────────────────

function FoodSearchField({ onSelect }: { onSelect: (food: FoodSearchResult) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FoodSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const search = (q: string) => {
    setQuery(q);
    if (timeout.current) clearTimeout(timeout.current);
    if (!q.trim()) {
      setResults([]);
      setOpen(false);
      return;
    }
    timeout.current = setTimeout(async () => {
      try {
        const { data } = await api.get<{ results: FoodSearchResult[] }>("/foods/search", {
          params: { q, limit: 10 },
        });
        setResults(data?.results ?? []);
        setOpen(true);
      } catch {
        setResults([]);
      }
    }, 350);
  };

  const select = (food: FoodSearchResult) => {
    onSelect(food);
    setQuery("");
    setResults([]);
    setOpen(false);
  };

  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-8 text-sm"
          placeholder="Search food..."
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      {open && results.length > 0 && (
        <div className="absolute z-50 mt-1 w-full rounded-lg border bg-white shadow-lg">
          {results.map((f) => (
            <button
              key={f.id}
              type="button"
              className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-gray-50"
              onClick={() => select(f)}
            >
              <span className="font-medium">{f.name}</span>
              <span className="text-xs text-muted-foreground">
                {f.calories} kcal / {f.serving_size}{f.unit}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Create Diet Plan Dialog ──────────────────────────────────────────────────

function CreateDietPlanDialog({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingFood, setPendingFood] = useState<FoodSearchResult | null>(null);
  const [pendingMealType, setPendingMealType] = useState("");
  const [pendingDayOfWeek, setPendingDayOfWeek] = useState("");
  const [pendingQty, setPendingQty] = useState("");
  const [pendingUnit, setPendingUnit] = useState("g");

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    reset,
  } = useForm<DietPlanFormValues>({
    resolver: zodResolver(dietPlanSchema),
    defaultValues: { meals: [] },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "meals" });

  const addMeal = () => {
    if (!pendingFood) { toast.error("Select a food first"); return; }
    if (!pendingMealType) { toast.error("Select a meal type"); return; }
    if (!pendingDayOfWeek) { toast.error("Select a day of week"); return; }
    if (!pendingQty || Number(pendingQty) <= 0) { toast.error("Enter a valid quantity"); return; }
    append({
      food_id: pendingFood.id,
      food_name: pendingFood.name,
      meal_type: pendingMealType,
      day_of_week: pendingDayOfWeek,
      quantity: pendingQty,
      unit: pendingUnit,
    });
    setPendingFood(null);
    setPendingMealType("");
    setPendingDayOfWeek("");
    setPendingQty("");
    setPendingUnit("g");
  };

  const onSubmit = async (values: DietPlanFormValues) => {
    try {
      setSaving(true);
      // Group flat meal items into the nested structure the backend expects:
      // meals: [{ day_of_week, meal_type, food_items: [{ food_item_id, quantity, unit }] }]
      const mealMap = new Map<string, { day_of_week: string; meal_type: string; food_items: { food_item_id: string; quantity: number; unit: string }[] }>();
      for (const m of values.meals) {
        const key = `${m.day_of_week}__${m.meal_type}`;
        if (!mealMap.has(key)) {
          mealMap.set(key, { day_of_week: m.day_of_week, meal_type: m.meal_type, food_items: [] });
        }
        mealMap.get(key)!.food_items.push({
          food_item_id: m.food_id,
          quantity: Number(m.quantity),
          unit: m.unit,
        });
      }
      const payload = {
        assigned_to_user_id: values.assigned_to_user_id,
        plan_name: values.plan_name,
        notes: values.notes || "",
        health_goal: values.health_goal || "",
        start_date: values.start_date,
        end_date: values.end_date,
        meals: Array.from(mealMap.values()),
      };
      await api.post("/diet-plans", payload);
      toast.success("Diet plan created successfully");
      reset({ meals: [] });
      setOpen(false);
      onCreated();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      toast.error(err?.response?.data?.detail ?? "Failed to create diet plan");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-green-600 hover:bg-green-700" size="sm">
          <Plus className="mr-1 h-4 w-4" />
          Create Diet Plan
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Diet Plan</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 pt-2">
          {/* Plan Details */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Assign to (User ID)</Label>
              <Input placeholder="User ID" {...register("assigned_to_user_id")} />
              {errors.assigned_to_user_id && (
                <p className="text-xs text-red-500">{errors.assigned_to_user_id.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Plan Name</Label>
              <Input placeholder="e.g. Weight Loss Phase 1" {...register("plan_name")} />
              {errors.plan_name && (
                <p className="text-xs text-red-500">{errors.plan_name.message}</p>
              )}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Notes (optional)</Label>
              <Input placeholder="Brief notes about the plan" {...register("notes")} />
            </div>
            <div className="space-y-1.5">
              <Label>Start Date</Label>
              <Input type="date" {...register("start_date")} />
              {errors.start_date && (
                <p className="text-xs text-red-500">{errors.start_date.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>End Date</Label>
              <Input type="date" {...register("end_date")} />
              {errors.end_date && (
                <p className="text-xs text-red-500">{errors.end_date.message}</p>
              )}
            </div>
          </div>

          <Separator />

          {/* Meal Items */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Meal Items</h3>
            {errors.meals?.message && (
              <p className="text-xs text-red-500">{errors.meals.message}</p>
            )}

            <div className="rounded-lg border bg-gray-50 p-3 space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <Label className="text-xs">Food</Label>
                  <FoodSearchField onSelect={(food) => setPendingFood(food)} />
                  {pendingFood && (
                    <p className="mt-1 text-xs text-green-600 font-medium">
                      Selected: {pendingFood.name}
                    </p>
                  )}
                </div>
                <div>
                  <Label className="text-xs">Day of Week</Label>
                  <Select value={pendingDayOfWeek || undefined} onValueChange={(v) => v && setPendingDayOfWeek(v)}>
                    <SelectTrigger className="text-sm">
                      <SelectValue placeholder="Select day" />
                    </SelectTrigger>
                    <SelectContent>
                      {DAY_OPTIONS.map((d) => (
                        <SelectItem key={d} value={d} className="capitalize">
                          {d.charAt(0).toUpperCase() + d.slice(1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <Label className="text-xs">Meal Type</Label>
                  <Select value={pendingMealType || undefined} onValueChange={(v) => v && setPendingMealType(v)}>
                    <SelectTrigger className="text-sm">
                      <SelectValue placeholder="Select meal" />
                    </SelectTrigger>
                    <SelectContent>
                      {MEAL_TYPES.map((m) => (
                        <SelectItem key={m} value={m} className="capitalize">
                          {m.charAt(0).toUpperCase() + m.slice(1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Quantity</Label>
                  <Input
                    type="number"
                    step="0.1"
                    min={1}
                    placeholder="100"
                    className="text-sm"
                    value={pendingQty}
                    onChange={(e) => setPendingQty(e.target.value)}
                  />
                </div>
                <div>
                  <Label className="text-xs">Unit</Label>
                  <Select value={pendingUnit} onValueChange={(v) => v && setPendingUnit(v)}>
                    <SelectTrigger className="text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {["g", "ml", "piece", "cup", "tbsp", "tsp"].map((u) => (
                        <SelectItem key={u} value={u}>{u}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end">
                  <Button
                    type="button"
                    size="sm"
                    onClick={addMeal}
                    className="w-full bg-green-600 hover:bg-green-700 text-sm"
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Add
                  </Button>
                </div>
              </div>
            </div>

            {fields.length > 0 && (
              <div className="rounded-lg border overflow-hidden">
                <div className="grid grid-cols-6 border-b bg-gray-50 px-3 py-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <span className="col-span-2">Food</span>
                  <span>Day</span>
                  <span>Meal</span>
                  <span>Qty</span>
                  <span></span>
                </div>
                {fields.map((field, idx) => (
                  <div
                    key={field.id}
                    className="grid grid-cols-6 items-center border-b px-3 py-2 text-sm last:border-0"
                  >
                    <span className="col-span-2 font-medium truncate pr-1">{field.food_name}</span>
                    <span className="text-muted-foreground capitalize">{field.day_of_week}</span>
                    <span className="text-muted-foreground capitalize">{field.meal_type}</span>
                    <span className="text-muted-foreground">{field.quantity} {field.unit}</span>
                    <button type="button" onClick={() => remove(idx)} className="flex justify-end">
                      <Trash2 className="h-3.5 w-3.5 text-red-400 hover:text-red-600" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => { reset({ meals: [] }); setOpen(false); }}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="bg-green-600 hover:bg-green-700">
              {saving ? "Creating..." : "Create Plan"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Client Row ───────────────────────────────────────────────────────────────

function ClientRow({ client }: { client: ClientSummary }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <div className="grid grid-cols-5 items-center border-b px-4 py-3 text-sm last:border-0 hover:bg-gray-50">
        <span className="font-medium text-gray-800 truncate pr-2">{client.name}</span>
        <span className="text-muted-foreground text-xs truncate">{client.email}</span>
        <span className="text-muted-foreground text-xs truncate">
          {client.active_plan ?? <span className="italic text-gray-400">No plan</span>}
        </span>
        <span className="text-muted-foreground text-xs">
          {client.last_log_date ? formatDate(client.last_log_date) : "—"}
        </span>
        <button
          className="flex items-center gap-1 text-xs text-green-600 hover:underline justify-end"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? (
            <>Hide <ChevronUp className="h-3.5 w-3.5" /></>
          ) : (
            <>Progress <ChevronDown className="h-3.5 w-3.5" /></>
          )}
        </button>
      </div>
      {expanded && (
        <div className="border-b bg-gray-50/50 px-6 py-4">
          <ProgressChart userId={client.user_id} />
        </div>
      )}
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function DieticianPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user && user.role !== "dietician") {
      router.replace("/dashboard");
    }
  }, [user, router]);

  const fetchClients = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get<ClientSummary[]>("/diet-plans/dietician/clients");
      setClients(Array.isArray(data) ? data : []);
    } catch {
      toast.error("Failed to load clients");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "dietician") fetchClients();
  }, [user, fetchClients]);

  if (user?.role !== "dietician") {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-green-500 border-t-transparent" />
      </div>
    );
  }

  const activeCount = clients.filter((c) => c.active_plan !== null).length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <UserCheck className="h-7 w-7 text-green-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dietician Dashboard</h1>
            <p className="text-sm text-muted-foreground">Welcome back, {user?.name}</p>
          </div>
        </div>
        <CreateDietPlanDialog onCreated={fetchClients} />
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500">
              <Users className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Clients</p>
              <p className="text-2xl font-bold text-gray-900">{loading ? "—" : clients.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-500">
              <ClipboardList className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Clients with Active Plans</p>
              <p className="text-2xl font-bold text-gray-900">{loading ? "—" : activeCount}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Clients Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardList className="h-4 w-4 text-green-600" />
            My Clients
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : clients.length === 0 ? (
            <div className="py-16 text-center">
              <ClipboardList className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                No clients yet. Create a diet plan assigned to a user to get started.
              </p>
              <div className="mt-4">
                <CreateDietPlanDialog onCreated={fetchClients} />
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[600px]">
                <div className="grid grid-cols-5 border-b bg-gray-50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <span>Name</span>
                  <span>Email</span>
                  <span>Active Plan</span>
                  <span>Last Logged</span>
                  <span className="text-right">Progress</span>
                </div>
                {clients.map((client) => (
                  <ClientRow key={client.user_id} client={client} />
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
