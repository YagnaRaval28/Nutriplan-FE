"use client";

import { useEffect, useState, useCallback } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  User,
  Activity,
  Scale,
  Flame,
  Zap,
  Target,
  Beef,
  Wheat,
  Droplets,
  Plus,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

import api from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import {
  cn,
  getInitials,
  formatNumber,
  formatDate,
  ACTIVITY_LEVELS,
  HEALTH_GOALS,
  DIET_TYPES,
} from "@/lib/utils";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

// ─── Types ────────────────────────────────────────────────────────────────────

interface HealthProfile {
  age: number | null;
  gender: string | null;
  weight_kg: number | null;
  height_cm: number | null;
  bmi: number | null;
  bmr: number | null;
  tdee: number | null;
  daily_calorie_goal: number | null;
  protein_goal_g: number | null;
  carbs_goal_g: number | null;
  fats_goal_g: number | null;
  health_goal: string | null;
  activity_level: string | null;
  diet_type: string | null;
  allergies: string[] | null;
}

interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  is_email_verified: boolean;
  health_profile: HealthProfile | null;
}

interface WeightLog {
  id: string;
  weight_kg: number;
  logged_at: string;
  bmi?: number | null;
}

function getApiErrorMessage(error: unknown, fallback: string): string {
  const maybeError = error as { response?: { data?: { detail?: string } } };
  return maybeError.response?.data?.detail ?? fallback;
}

// ─── Zod Schemas ─────────────────────────────────────────────────────────────

const basicSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
});

const healthSchema = z.object({
  age: z
    .string()
    .min(1, "Age is required")
    .refine((v) => Number(v) >= 1 && Number(v) <= 120, "Enter a valid age"),
  gender: z.enum(["male", "female", "other"]).refine((v) => !!v, "Please select a gender"),
  weight_kg: z
    .string()
    .min(1, "Weight is required")
    .refine((v) => Number(v) > 0 && Number(v) < 500, "Enter a valid weight"),
  height_cm: z
    .string()
    .min(1, "Height is required")
    .refine(
      (v) => Number(v) > 0 && Number(v) < 300,
      "Enter a valid height"
    ),
  health_goal: z.string().min(1, "Please select a health goal"),
  activity_level: z.string().min(1, "Please select an activity level"),
  diet_type: z.string().min(1, "Please select a diet type"),
  allergies: z.string().optional(),
});

const weightLogSchema = z.object({
  weight_kg: z
    .string()
    .min(1, "Weight is required")
    .refine((v) => Number(v) > 0 && Number(v) < 500, "Enter a valid weight"),
});

type BasicFormValues = z.infer<typeof basicSchema>;
type HealthFormValues = z.infer<typeof healthSchema>;
type WeightLogFormValues = z.infer<typeof weightLogSchema>;

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatInfoCard({
  icon: Icon,
  label,
  value,
  unit,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number | null | undefined;
  unit?: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-white p-4 shadow-sm">
      <div className={cn("flex h-10 w-10 items-center justify-center rounded-lg", color)}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-lg font-semibold text-gray-800">
          {value != null ? `${formatNumber(Number(value))} ${unit ?? ""}` : "—"}
        </p>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const { user, updateUser } = useAuthStore();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [savingBasic, setSavingBasic] = useState(false);
  const [savingHealth, setSavingHealth] = useState(false);
  const [loggingWeight, setLoggingWeight] = useState(false);
  const [showWeightLog, setShowWeightLog] = useState(false);

  // ── Basic profile form ──
  const {
    register: regBasic,
    handleSubmit: handleBasic,
    formState: { errors: errBasic },
    reset: resetBasic,
  } = useForm<BasicFormValues>({ resolver: zodResolver(basicSchema) });

  // ── Health profile form ──
  const {
    register: regHealth,
    handleSubmit: handleHealth,
    control: healthControl,
    formState: { errors: errHealth },
    reset: resetHealth,
  } = useForm<HealthFormValues>({ resolver: zodResolver(healthSchema) });

  // ── Weight log form ──
  const {
    register: regWeight,
    handleSubmit: handleWeight,
    formState: { errors: errWeight },
    reset: resetWeight,
  } = useForm<WeightLogFormValues>({ resolver: zodResolver(weightLogSchema) });

  // ── Load data ──
  const fetchProfile = useCallback(async () => {
    try {
      setLoadingProfile(true);
      const { data } = await api.get<UserProfile>("/users/profile");
      setProfile(data);
      resetBasic({ name: data.name });
      const hp = data.health_profile;
      if (hp) {
        resetHealth({
          age: hp.age?.toString() ?? "",
          gender: (hp.gender as "male" | "female" | "other") ?? undefined,
          weight_kg: hp.weight_kg?.toString() ?? "",
          height_cm: hp.height_cm?.toString() ?? "",
          health_goal: hp.health_goal ?? "",
          activity_level: hp.activity_level ?? "",
          diet_type: hp.diet_type ?? "",
          allergies: hp.allergies?.join(", ") ?? "",
        });
      }
    } catch {
      toast.error("Failed to load profile");
    } finally {
      setLoadingProfile(false);
    }
  }, [resetBasic, resetHealth]);

  const fetchWeightLogs = useCallback(async () => {
    try {
      setLoadingLogs(true);
      const { data } = await api.get<WeightLog[]>("/users/weight-logs");
      setWeightLogs(Array.isArray(data) ? data.slice(0, 7) : []);
    } catch {
      setWeightLogs([]);
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
    fetchWeightLogs();
  }, [fetchProfile, fetchWeightLogs]);

  // ── Submit basic ──
  const onBasicSubmit = async (values: BasicFormValues) => {
    try {
      setSavingBasic(true);
      const { data } = await api.put<UserProfile>("/users/profile", { name: values.name });
      setProfile(data);
      updateUser({ name: values.name });
      toast.success("Profile updated successfully");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to update profile"));
    } finally {
      setSavingBasic(false);
    }
  };

  // ── Submit health ──
  const onHealthSubmit = async (values: HealthFormValues) => {
    try {
      setSavingHealth(true);
      const payload = {
        age: Number(values.age),
        gender: values.gender,
        weight_kg: Number(values.weight_kg),
        height_cm: Number(values.height_cm),
        health_goal: values.health_goal,
        activity_level: values.activity_level,
        diet_type: values.diet_type,
        allergies: values.allergies
          ? values.allergies
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
      };
      await api.post("/users/health-profile", payload);
      // Refresh full profile to get computed BMI/BMR/TDEE
      await fetchProfile();
      toast.success("Health profile saved successfully");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to save health profile"));
    } finally {
      setSavingHealth(false);
    }
  };

  // ── Submit weight log ──
  const onWeightSubmit = async (values: WeightLogFormValues) => {
    try {
      setLoggingWeight(true);
      await api.post("/users/weight-logs", { weight_kg: Number(values.weight_kg) });
      toast.success("Weight logged");
      resetWeight();
      fetchWeightLogs();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to log weight"));
    } finally {
      setLoggingWeight(false);
    }
  };

  const hp = profile?.health_profile;
  const roleBadgeColor =
    profile?.role === "admin"
      ? "bg-red-100 text-red-700"
      : profile?.role === "dietician"
      ? "bg-blue-100 text-blue-700"
      : profile?.role === "doctor"
      ? "bg-purple-100 text-purple-700"
      : "bg-green-100 text-green-700";

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your personal information and health settings
        </p>
      </div>

      {/* ── SECTION 1: Basic Profile ── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="h-4 w-4 text-green-600" />
            Basic Profile
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingProfile ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-16 rounded-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
              {/* Avatar */}
              <div className="flex flex-col items-center gap-2">
                <Avatar className="h-20 w-20 text-2xl">
                  <AvatarFallback className="bg-green-100 text-green-700 text-xl font-bold">
                    {getInitials(profile?.name ?? user?.name ?? "U")}
                  </AvatarFallback>
                </Avatar>
                <p className="text-xs text-muted-foreground">Photo upload coming soon</p>
                <Badge className={cn("text-xs capitalize", roleBadgeColor)}>
                  {profile?.role ?? user?.role}
                </Badge>
                {profile?.is_email_verified && (
                  <Badge className="bg-emerald-100 text-emerald-700 text-xs">
                    Email Verified
                  </Badge>
                )}
              </div>

              {/* Form */}
              <form
                onSubmit={handleBasic(onBasicSubmit)}
                className="flex-1 space-y-4"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="name">Full Name</Label>
                    <Input
                      id="name"
                      placeholder="Your full name"
                      {...regBasic("name")}
                    />
                    {errBasic.name && (
                      <p className="text-xs text-red-500">{errBasic.name.message}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label>Email</Label>
                    <Input
                      value={profile?.email ?? user?.email ?? ""}
                      disabled
                      className="bg-gray-50 text-muted-foreground"
                    />
                    <p className="text-xs text-muted-foreground">
                      Email cannot be changed
                    </p>
                  </div>
                </div>
                <Button
                  type="submit"
                  disabled={savingBasic}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {savingBasic ? "Saving..." : "Save Profile"}
                </Button>
              </form>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── SECTION 2: Health Profile ── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="h-4 w-4 text-green-600" />
            Health Profile
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {loadingProfile ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <form onSubmit={handleHealth(onHealthSubmit)} className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {/* Age */}
                <div className="space-y-1.5">
                  <Label htmlFor="age">Age (years)</Label>
                  <Input
                    id="age"
                    type="number"
                    min={1}
                    max={120}
                    placeholder="e.g. 28"
                    {...regHealth("age")}
                  />
                  {errHealth.age && (
                    <p className="text-xs text-red-500">{errHealth.age.message}</p>
                  )}
                </div>

                {/* Gender */}
                <div className="space-y-1.5">
                  <Label>Gender</Label>
                  <Controller
                    control={healthControl}
                    name="gender"
                    render={({ field }) => (
                      <Select onValueChange={field.onChange} value={field.value || undefined}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select gender" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errHealth.gender && (
                    <p className="text-xs text-red-500">{errHealth.gender.message}</p>
                  )}
                </div>

                {/* Weight */}
                <div className="space-y-1.5">
                  <Label htmlFor="weight_kg">Weight (kg)</Label>
                  <Input
                    id="weight_kg"
                    type="number"
                    step="0.1"
                    min={1}
                    placeholder="e.g. 70.5"
                    {...regHealth("weight_kg")}
                  />
                  {errHealth.weight_kg && (
                    <p className="text-xs text-red-500">{errHealth.weight_kg.message}</p>
                  )}
                </div>

                {/* Height */}
                <div className="space-y-1.5">
                  <Label htmlFor="height_cm">Height (cm)</Label>
                  <Input
                    id="height_cm"
                    type="number"
                    step="0.1"
                    min={1}
                    placeholder="e.g. 175"
                    {...regHealth("height_cm")}
                  />
                  {errHealth.height_cm && (
                    <p className="text-xs text-red-500">{errHealth.height_cm.message}</p>
                  )}
                </div>

                {/* Health Goal */}
                <div className="space-y-1.5">
                  <Label>Health Goal</Label>
                  <Controller
                    control={healthControl}
                    name="health_goal"
                    render={({ field }) => (
                      <Select onValueChange={field.onChange} value={field.value || undefined}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select goal" />
                        </SelectTrigger>
                        <SelectContent>
                          {HEALTH_GOALS.map((g) => (
                            <SelectItem key={g.value} value={g.value}>
                              {g.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errHealth.health_goal && (
                    <p className="text-xs text-red-500">{errHealth.health_goal.message}</p>
                  )}
                </div>

                {/* Activity Level */}
                <div className="space-y-1.5">
                  <Label>Activity Level</Label>
                  <Controller
                    control={healthControl}
                    name="activity_level"
                    render={({ field }) => (
                      <Select onValueChange={field.onChange} value={field.value || undefined}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select activity" />
                        </SelectTrigger>
                        <SelectContent>
                          {ACTIVITY_LEVELS.map((a) => (
                            <SelectItem key={a.value} value={a.value}>
                              {a.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errHealth.activity_level && (
                    <p className="text-xs text-red-500">
                      {errHealth.activity_level.message}
                    </p>
                  )}
                </div>

                {/* Diet Type */}
                <div className="space-y-1.5">
                  <Label>Diet Type</Label>
                  <Controller
                    control={healthControl}
                    name="diet_type"
                    render={({ field }) => (
                      <Select onValueChange={field.onChange} value={field.value || undefined}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select diet" />
                        </SelectTrigger>
                        <SelectContent>
                          {DIET_TYPES.map((d) => (
                            <SelectItem key={d.value} value={d.value}>
                              {d.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errHealth.diet_type && (
                    <p className="text-xs text-red-500">{errHealth.diet_type.message}</p>
                  )}
                </div>

                {/* Allergies */}
                <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
                  <Label htmlFor="allergies">
                    Allergies{" "}
                    <span className="text-muted-foreground text-xs">(comma-separated)</span>
                  </Label>
                  <Input
                    id="allergies"
                    placeholder="e.g. peanuts, shellfish, gluten"
                    {...regHealth("allergies")}
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={savingHealth}
                className="bg-green-600 hover:bg-green-700"
              >
                {savingHealth ? "Saving..." : "Save Health Profile"}
              </Button>
            </form>
          )}

          {/* ── Computed Stats ── */}
          {hp && (hp.bmi || hp.bmr || hp.tdee || hp.daily_calorie_goal) && (
            <>
              <Separator />
              <div>
                <h3 className="mb-4 text-sm font-semibold text-gray-700">
                  Calculated Health Stats
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  <StatInfoCard
                    icon={Scale}
                    label="BMI"
                    value={hp.bmi}
                    color="bg-blue-500"
                  />
                  <StatInfoCard
                    icon={Flame}
                    label="BMR"
                    value={hp.bmr}
                    unit="kcal"
                    color="bg-orange-500"
                  />
                  <StatInfoCard
                    icon={Zap}
                    label="TDEE"
                    value={hp.tdee}
                    unit="kcal"
                    color="bg-yellow-500"
                  />
                  <StatInfoCard
                    icon={Target}
                    label="Daily Calorie Goal"
                    value={hp.daily_calorie_goal}
                    unit="kcal"
                    color="bg-green-500"
                  />
                  <StatInfoCard
                    icon={Beef}
                    label="Protein Goal"
                    value={hp.protein_goal_g}
                    unit="g"
                    color="bg-red-500"
                  />
                  <StatInfoCard
                    icon={Wheat}
                    label="Carbs Goal"
                    value={hp.carbs_goal_g}
                    unit="g"
                    color="bg-amber-500"
                  />
                  <StatInfoCard
                    icon={Droplets}
                    label="Fats Goal"
                    value={hp.fats_goal_g}
                    unit="g"
                    color="bg-indigo-500"
                  />
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* ── SECTION 3: Weight Log ── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Scale className="h-4 w-4 text-green-600" />
              Weight Log
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowWeightLog((v) => !v)}
              className="gap-1 text-xs text-muted-foreground"
            >
              {showWeightLog ? (
                <>
                  Hide <ChevronUp className="h-3 w-3" />
                </>
              ) : (
                <>
                  Expand <ChevronDown className="h-3 w-3" />
                </>
              )}
            </Button>
          </div>
        </CardHeader>

        {showWeightLog && (
          <CardContent className="space-y-6">
            {/* Log new weight */}
            <form
              onSubmit={handleWeight(onWeightSubmit)}
              className="flex items-end gap-3"
            >
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="log_weight">Log Today&apos;s Weight (kg)</Label>
                <Input
                  id="log_weight"
                  type="number"
                  step="0.1"
                  min={1}
                  placeholder="e.g. 71.2"
                  {...regWeight("weight_kg")}
                />
                {errWeight.weight_kg && (
                  <p className="text-xs text-red-500">{errWeight.weight_kg.message}</p>
                )}
              </div>
              <Button
                type="submit"
                disabled={loggingWeight}
                className="bg-green-600 hover:bg-green-700"
              >
                <Plus className="mr-1 h-4 w-4" />
                {loggingWeight ? "Logging..." : "Log Weight"}
              </Button>
            </form>

            <Separator />

            {/* Last 7 entries */}
            <div>
              <h3 className="mb-3 text-sm font-semibold text-gray-700">
                Recent Weight Entries (last 7)
              </h3>
              {loadingLogs ? (
                <div className="space-y-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : weightLogs.length === 0 ? (
                <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                  No weight entries yet. Log your first weight above.
                </p>
              ) : (
                <div className="overflow-hidden rounded-lg border">
                  <div className="grid grid-cols-3 border-b bg-gray-50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <span>Date</span>
                    <span className="text-right">Weight (kg)</span>
                    <span className="text-right">BMI</span>
                  </div>
                  {weightLogs.map((log) => (
                    <div
                      key={log.id}
                      className="grid grid-cols-3 border-b px-4 py-2.5 text-sm last:border-0 hover:bg-gray-50"
                    >
                      <span className="text-gray-600">{formatDate(log.logged_at)}</span>
                      <span className="text-right font-medium">{log.weight_kg} kg</span>
                      <span className="text-right text-muted-foreground">
                        {log.bmi ? formatNumber(log.bmi) : "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
