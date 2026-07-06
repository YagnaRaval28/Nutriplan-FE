"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  Users,
  UserCheck,
  Stethoscope,
  TrendingUp,
  Sparkles,
  DollarSign,
  Plus,
  Trash2,
  CheckCircle,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldCheck,
  Salad,
} from "lucide-react";

import api from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { cn, formatDate } from "@/lib/utils";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Analytics {
  total_users: number;
  total_dieticians: number;
  total_doctors: number;
  new_signups_this_month: number;
  ai_recipes_generated: number;
  revenue: {
    this_month: number;
    currency?: string;
  };
  subscriptions_by_plan?: Record<string, number>;
}

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  is_email_verified: boolean;
  created_at: string;
}

interface Dietician {
  id: string;
  user_id: string;
  name: string;
  email: string;
  license_number: string;
  specialization: string;
  verification_status: "pending" | "approved" | "rejected";
}

interface Doctor {
  id: string;
  user_id: string;
  name: string;
  email: string;
  hospital_name: string;
  specialization?: string;
  verification_status: "pending" | "approved" | "rejected";
}

interface FoodItem {
  id: string;
  name: string;
  calories_per_100g: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  is_vegetarian: boolean;
  serving_size?: number;
  unit?: string;
}

function getApiErrorMessage(error: unknown, fallback: string): string {
  const maybeError = error as { response?: { data?: { detail?: string } } };
  return maybeError.response?.data?.detail ?? fallback;
}

// ─── Zod Schema for Add Food ──────────────────────────────────────────────────

const foodSchema = z.object({
  name: z.string().min(2, "Name is required"),
  calories: z.string().min(1, "Required").refine((v) => Number(v) >= 0, "Must be >= 0"),
  protein_g: z.string().min(1, "Required").refine((v) => Number(v) >= 0, "Must be >= 0"),
  carbs_g: z.string().min(1, "Required").refine((v) => Number(v) >= 0, "Must be >= 0"),
  fats_g: z.string().min(1, "Required").refine((v) => Number(v) >= 0, "Must be >= 0"),
  serving_size: z.string().optional(),
  unit: z.string().optional(),
});

type FoodFormValues = z.infer<typeof foodSchema>;

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  color: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-5">
        <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl", color)}>
          <Icon className="h-6 w-6 text-white" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

function VerificationBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-yellow-100 text-yellow-700",
    approved: "bg-green-100 text-green-700",
    rejected: "bg-red-100 text-red-700",
  };
  return (
    <Badge className={cn("capitalize", map[status] ?? "bg-gray-100 text-gray-700")}>
      {status}
    </Badge>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function TableHeader({ cols }: { cols: string[] }) {
  return (
    <div
      className="grid border-b bg-gray-50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"
      style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}
    >
      {cols.map((c) => (
        <span key={c}>{c}</span>
      ))}
    </div>
  );
}

// ─── Add Food Dialog ──────────────────────────────────────────────────────────

function AddFoodDialog({ onAdded }: { onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<FoodFormValues>({ resolver: zodResolver(foodSchema) });

  const onSubmit = async (values: FoodFormValues) => {
    try {
      setSaving(true);
      await api.post("/admin/food-database", {
        name: values.name,
        calories: Number(values.calories),
        protein_g: Number(values.protein_g),
        carbs_g: Number(values.carbs_g),
        fats_g: Number(values.fats_g),
        serving_size: values.serving_size ? Number(values.serving_size) : 100,
        unit: values.unit || "g",
      });
      toast.success("Food item added");
      reset();
      setOpen(false);
      onAdded();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to add food item"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <Button className="bg-green-600 hover:bg-green-700" size="sm">
          <Plus className="mr-1 h-4 w-4" /> Add Food
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add Food Item</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input placeholder="e.g. Brown Rice" {...register("name")} />
            {errors.name && (
              <p className="text-xs text-red-500">{errors.name.message}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Calories (per 100g)</Label>
              <Input type="number" step="0.1" min={0} placeholder="350" {...register("calories")} />
              {errors.calories && (
                <p className="text-xs text-red-500">{errors.calories.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Protein (g)</Label>
              <Input type="number" step="0.1" min={0} placeholder="7.5" {...register("protein_g")} />
              {errors.protein_g && (
                <p className="text-xs text-red-500">{errors.protein_g.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Carbs (g)</Label>
              <Input type="number" step="0.1" min={0} placeholder="77" {...register("carbs_g")} />
              {errors.carbs_g && (
                <p className="text-xs text-red-500">{errors.carbs_g.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Fats (g)</Label>
              <Input type="number" step="0.1" min={0} placeholder="2.7" {...register("fats_g")} />
              {errors.fats_g && (
                <p className="text-xs text-red-500">{errors.fats_g.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Serving Size</Label>
              <Input type="number" step="0.1" min={0} placeholder="100" {...register("serving_size")} />
            </div>
            <div className="space-y-1.5">
              <Label>Unit</Label>
              <Input placeholder="g / ml / pc" {...register("unit")} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-green-600 hover:bg-green-700"
            >
              {saving ? "Adding..." : "Add Food"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AdminPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);

  // Users tab
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersPage, setUsersPage] = useState(1);
  const [usersTotal, setUsersTotal] = useState(0);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Dieticians
  const [dieticians, setDieticians] = useState<Dietician[]>([]);
  const [loadingDieticians, setLoadingDieticians] = useState(false);

  // Doctors
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);

  // Food
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [loadingFoods, setLoadingFoods] = useState(false);
  const [foodSearch, setFoodSearch] = useState("");
  const searchTimeout = useRef<NodeJS.Timeout | null>(null);

  // ── Guard ──
  useEffect(() => {
    if (user && user.role !== "admin") {
      router.replace("/dashboard");
    }
  }, [user, router]);

  // ── Analytics ──
  useEffect(() => {
    (async () => {
      try {
        setLoadingAnalytics(true);
        const { data } = await api.get<Analytics>("/admin/analytics");
        setAnalytics(data);
      } catch {
        toast.error("Failed to load analytics");
      } finally {
        setLoadingAnalytics(false);
      }
    })();
  }, []);

  // ── Users ──
  const fetchUsers = useCallback(async (page: number) => {
    try {
      setLoadingUsers(true);
      const { data } = await api.get("/admin/users", {
        params: { page, limit: 20 },
      });
      setUsers(Array.isArray(data?.users) ? data.users : Array.isArray(data) ? data : []);
      setUsersTotal(data?.total ?? data?.length ?? 0);
    } catch {
      toast.error("Failed to load users");
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  const toggleUserActive = async (id: string) => {
    try {
      await api.put(`/admin/users/${id}/toggle-active`);
      toast.success("User status updated");
      fetchUsers(usersPage);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Action failed"));
    }
  };

  // ── Dieticians ──
  const fetchDieticians = useCallback(async () => {
    try {
      setLoadingDieticians(true);
      const { data } = await api.get("/admin/dieticians");
      setDieticians(Array.isArray(data) ? data : data?.dieticians ?? []);
    } catch {
      toast.error("Failed to load dieticians");
    } finally {
      setLoadingDieticians(false);
    }
  }, []);

  const verifyProfessional = async (
    userId: string,
    action: "approve" | "reject"
  ) => {
    try {
      await api.put(`/admin/verify/${userId}`, null, { params: { action } });
      toast.success(`${action === "approve" ? "Approved" : "Rejected"} successfully`);
      fetchDieticians();
      fetchDoctors();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Action failed"));
    }
  };

  // ── Doctors ──
  const fetchDoctors = useCallback(async () => {
    try {
      setLoadingDoctors(true);
      const { data } = await api.get("/admin/doctors");
      setDoctors(Array.isArray(data) ? data : data?.doctors ?? []);
    } catch {
      toast.error("Failed to load doctors");
    } finally {
      setLoadingDoctors(false);
    }
  }, []);

  // ── Food ──
  const fetchFoods = useCallback(async (q: string) => {
    try {
      setLoadingFoods(true);
      const { data } = await api.get("/foods/search", { params: { q, limit: 20 } });
      setFoods(Array.isArray(data) ? data : data?.foods ?? []);
    } catch {
      toast.error("Failed to load food database");
    } finally {
      setLoadingFoods(false);
    }
  }, []);

  const deleteFood = async (id: string) => {
    if (!confirm("Delete this food item?")) return;
    try {
      await api.delete(`/admin/food-database/${id}`);
      toast.success("Food item deleted");
      fetchFoods(foodSearch);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Delete failed"));
    }
  };

  const handleFoodSearch = (q: string) => {
    setFoodSearch(q);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => fetchFoods(q), 400);
  };

  // Tab change handlers
  const handleTabChange = (tab: string) => {
    if (tab === "users" && users.length === 0) fetchUsers(1);
    if (tab === "dieticians" && dieticians.length === 0) fetchDieticians();
    if (tab === "doctors" && doctors.length === 0) fetchDoctors();
    if (tab === "food" && foods.length === 0) fetchFoods("");
  };

  // Initial load of users
  useEffect(() => {
    fetchUsers(1);
  }, [fetchUsers]);

  if (user?.role !== "admin") {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-green-500 border-t-transparent" />
      </div>
    );
  }

  const totalPages = Math.ceil(usersTotal / 20) || 1;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <ShieldCheck className="h-7 w-7 text-green-600" />
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Platform overview and management
          </p>
        </div>
      </div>

      {/* ── Analytics ── */}
      {loadingAnalytics ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : analytics ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              icon={Users}
              label="Total Users"
              value={analytics.total_users.toLocaleString()}
              color="bg-blue-500"
            />
            <StatCard
              icon={UserCheck}
              label="Total Dieticians"
              value={analytics.total_dieticians.toLocaleString()}
              color="bg-green-500"
            />
            <StatCard
              icon={Stethoscope}
              label="Total Doctors"
              value={analytics.total_doctors.toLocaleString()}
              color="bg-purple-500"
            />
            <StatCard
              icon={TrendingUp}
              label="New Signups This Month"
              value={analytics.new_signups_this_month.toLocaleString()}
              color="bg-orange-500"
            />
            <StatCard
              icon={Sparkles}
              label="AI Recipes Generated"
              value={analytics.ai_recipes_generated.toLocaleString()}
              color="bg-indigo-500"
            />
            <StatCard
              icon={DollarSign}
              label="Revenue This Month"
              value={`${analytics.revenue?.currency ?? "₹"}${(analytics.revenue?.this_month ?? 0).toLocaleString()}`}
              color="bg-emerald-500"
            />
          </div>

          {/* Subscription breakdown */}
          {analytics.subscriptions_by_plan &&
            Object.keys(analytics.subscriptions_by_plan).length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Subscriptions by Plan</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  {Object.entries(analytics.subscriptions_by_plan).map(
                    ([plan, count]) => (
                      <Badge
                        key={plan}
                        className="bg-gray-100 px-3 py-1 text-gray-800"
                      >
                        {plan}:{" "}
                        <span className="ml-1 font-bold">
                          {(count as number).toLocaleString()}
                        </span>
                      </Badge>
                    )
                  )}
                </CardContent>
              </Card>
            )}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Analytics unavailable.</p>
      )}

      {/* ── Tabs ── */}
      <Tabs defaultValue="users" onValueChange={handleTabChange}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="dieticians">Dieticians</TabsTrigger>
          <TabsTrigger value="doctors">Doctors</TabsTrigger>
          <TabsTrigger value="food">Food Database</TabsTrigger>
        </TabsList>

        {/* ── Users Tab ── */}
        <TabsContent value="users" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">All Users</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loadingUsers ? (
                <div className="space-y-2 p-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : users.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No users found.
                </p>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <div className="min-w-[700px]">
                      <div className="grid grid-cols-6 border-b bg-gray-50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        <span>Name</span>
                        <span>Email</span>
                        <span>Role</span>
                        <span>Status</span>
                        <span>Verified</span>
                        <span>Joined</span>
                      </div>
                      {users.map((u) => (
                        <div
                          key={u.id}
                          className="grid grid-cols-6 items-center border-b px-4 py-3 text-sm last:border-0 hover:bg-gray-50"
                        >
                          <span className="font-medium text-gray-800 truncate pr-2">
                            {u.name}
                          </span>
                          <span className="text-muted-foreground truncate pr-2">
                            {u.email}
                          </span>
                          <span>
                            <Badge className="capitalize bg-gray-100 text-gray-700">
                              {u.role}
                            </Badge>
                          </span>
                          <span>
                            <Button
                              size="sm"
                              variant="outline"
                              className={cn(
                                "h-7 px-2 text-xs",
                                u.is_active
                                  ? "border-green-300 text-green-700 hover:bg-green-50"
                                  : "border-red-300 text-red-700 hover:bg-red-50"
                              )}
                              onClick={() => toggleUserActive(u.id)}
                            >
                              {u.is_active ? "Active" : "Inactive"}
                            </Button>
                          </span>
                          <span>
                            {u.is_email_verified ? (
                              <CheckCircle className="h-4 w-4 text-green-500" />
                            ) : (
                              <XCircle className="h-4 w-4 text-red-400" />
                            )}
                          </span>
                          <span className="text-muted-foreground text-xs">
                            {formatDate(u.created_at)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Pagination */}
                  <div className="flex items-center justify-between border-t px-4 py-3">
                    <p className="text-xs text-muted-foreground">
                      Page {usersPage} of {totalPages}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={usersPage === 1}
                        onClick={() => {
                          const p = usersPage - 1;
                          setUsersPage(p);
                          fetchUsers(p);
                        }}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Prev
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={usersPage >= totalPages}
                        onClick={() => {
                          const p = usersPage + 1;
                          setUsersPage(p);
                          fetchUsers(p);
                        }}
                      >
                        Next
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Dieticians Tab ── */}
        <TabsContent value="dieticians" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Dietician Verification</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loadingDieticians ? (
                <div className="space-y-2 p-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : dieticians.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No dieticians found.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <div className="min-w-[700px]">
                    <div className="grid grid-cols-6 border-b bg-gray-50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <span>Name</span>
                      <span>Email</span>
                      <span>License</span>
                      <span>Specialization</span>
                      <span>Status</span>
                      <span>Actions</span>
                    </div>
                    {dieticians.map((d) => (
                      <div
                        key={d.user_id}
                        className="grid grid-cols-6 items-center border-b px-4 py-3 text-sm last:border-0 hover:bg-gray-50"
                      >
                        <span className="font-medium text-gray-800 truncate pr-2">
                          {d.name}
                        </span>
                        <span className="text-muted-foreground truncate pr-2">
                          {d.email}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {d.license_number}
                        </span>
                        <span className="text-muted-foreground truncate">
                          {d.specialization}
                        </span>
                        <VerificationBadge status={d.verification_status} />
                        <div className="flex gap-1.5">
                          <Button
                            size="sm"
                            className="h-7 bg-green-600 px-2 text-xs hover:bg-green-700"
                            disabled={d.verification_status === "approved"}
                            onClick={() => verifyProfessional(d.user_id, "approve")}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 border-red-300 px-2 text-xs text-red-600 hover:bg-red-50"
                            disabled={d.verification_status === "rejected"}
                            onClick={() => verifyProfessional(d.user_id, "reject")}
                          >
                            Reject
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Doctors Tab ── */}
        <TabsContent value="doctors" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Doctor Verification</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loadingDoctors ? (
                <div className="space-y-2 p-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : doctors.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No doctors found.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <div className="min-w-[750px]">
                    <div className="grid grid-cols-6 border-b bg-gray-50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <span>Name</span>
                      <span>Email</span>
                      <span>Hospital</span>
                      <span>Specialization</span>
                      <span>Status</span>
                      <span>Actions</span>
                    </div>
                    {doctors.map((d) => (
                      <div
                        key={d.user_id}
                        className="grid grid-cols-6 items-center border-b px-4 py-3 text-sm last:border-0 hover:bg-gray-50"
                      >
                        <span className="font-medium text-gray-800 truncate pr-2">
                          {d.name}
                        </span>
                        <span className="text-muted-foreground truncate pr-2">
                          {d.email}
                        </span>
                        <span className="text-muted-foreground truncate pr-2">
                          {d.hospital_name}
                        </span>
                        <span className="text-muted-foreground truncate">
                          {d.specialization ?? "—"}
                        </span>
                        <VerificationBadge status={d.verification_status} />
                        <div className="flex gap-1.5">
                          <Button
                            size="sm"
                            className="h-7 bg-green-600 px-2 text-xs hover:bg-green-700"
                            disabled={d.verification_status === "approved"}
                            onClick={() => verifyProfessional(d.user_id, "approve")}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 border-red-300 px-2 text-xs text-red-600 hover:bg-red-50"
                            disabled={d.verification_status === "rejected"}
                            onClick={() => verifyProfessional(d.user_id, "reject")}
                          >
                            Reject
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Food Database Tab ── */}
        <TabsContent value="food" className="mt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Food Database</CardTitle>
                <AddFoodDialog onAdded={() => fetchFoods(foodSearch)} />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Search foods..."
                  value={foodSearch}
                  onChange={(e) => handleFoodSearch(e.target.value)}
                />
              </div>

              {loadingFoods ? (
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : foods.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No food items found.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border">
                  <div className="min-w-[650px]">
                    <div className="grid grid-cols-7 border-b bg-gray-50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <span className="col-span-2">Name</span>
                      <span>Calories</span>
                      <span>Protein</span>
                      <span>Carbs</span>
                      <span>Fats</span>
                      <span>Actions</span>
                    </div>
                    {foods.map((f) => (
                      <div
                        key={f.id}
                        className="grid grid-cols-7 items-center border-b px-4 py-3 text-sm last:border-0 hover:bg-gray-50"
                      >
                        <span className="col-span-2 font-medium text-gray-800 truncate pr-2 flex items-center gap-1.5">
                          {f.is_vegetarian && (
                            <Salad className="h-3.5 w-3.5 text-green-500 shrink-0" />
                          )}
                          {f.name}
                        </span>
                        <span className="text-muted-foreground">
                          {f.calories_per_100g} kcal
                        </span>
                        <span className="text-muted-foreground">{f.protein_g}g</span>
                        <span className="text-muted-foreground">{f.carbs_g}g</span>
                        <span className="text-muted-foreground">{f.fats_g}g</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-red-500 hover:bg-red-50 hover:text-red-600"
                          onClick={() => deleteFood(f.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
