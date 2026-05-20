"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, TrendingUp, Scale, BarChart2 } from "lucide-react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

import api from "@/lib/api";
import { cn } from "@/lib/utils";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DailyBreakdownRow {
  date: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
}

interface WeeklyReport {
  week: string;
  start_date: string;
  end_date: string;
  summary: {
    avg_daily_calories: number;
    calorie_goal: number;
    goal_achievement_percent: number;
    days_logged: number;
  };
  daily_breakdown: DailyBreakdownRow[];
}

interface MonthlyReport {
  month: string;
  start_date: string;
  end_date: string;
  summary: {
    total_calories_consumed: number;
    avg_daily_calories: number;
    days_logged: number;
    days_in_month: number;
  };
  daily_breakdown: DailyBreakdownRow[];
}

interface CalorieTrendPoint {
  date: string;
  calories: number;
}

interface WeightTrendPoint {
  date: string;
  weight_kg: number;
}

interface ProgressReport {
  calorie_trend: CalorieTrendPoint[];
  weight_trend: WeightTrendPoint[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function currentWeek(): string {
  const now = new Date();
  const jan1 = new Date(now.getFullYear(), 0, 1);
  const weekNum = Math.ceil(
    ((now.getTime() - jan1.getTime()) / 86400000 + jan1.getDay() + 1) / 7
  );
  return `${now.getFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function todayStr(): string {
  return new Date().toISOString().split("T")[0];
}

function sevenDaysAgoStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d.toISOString().split("T")[0];
}

function fmtShortDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function StatCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className={cn("rounded-xl border border-gray-100 bg-gray-50 p-4", accent)}>
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className="text-2xl font-bold text-gray-900 mt-1 leading-none">
        {value}
      </p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}

// ─── Custom tooltip ───────────────────────────────────────────────────────────

interface TooltipPayload {
  name: string;
  value: number;
  color: string;
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold text-gray-700 mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>
          {p.name}: <strong>{Math.round(p.value)}</strong>
        </p>
      ))}
    </div>
  );
}

// ─── Weekly tab ───────────────────────────────────────────────────────────────

function WeeklyTab() {
  const [week, setWeek] = useState(currentWeek());
  const [report, setReport] = useState<WeeklyReport | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchReport = useCallback(
    async (w: string) => {
      try {
        setLoading(true);
        const res = await api.get<WeeklyReport>(
          `/reports/weekly?week=${encodeURIComponent(w)}`
        );
        setReport(res.data);
      } catch {
        toast.error("Failed to load weekly report");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchReport(week);
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const chartData = (report?.daily_breakdown ?? []).map((row) => ({
    day: fmtShortDate(row.date),
    calories: Math.round(row.calories),
  }));

  return (
    <div className="space-y-5">
      {/* Week picker */}
      <div className="flex items-end gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-600">
            Select Week
          </label>
          <Input
            type="week"
            value={week}
            onChange={(e) => setWeek(e.target.value)}
            className="w-48"
          />
        </div>
        <Button
          onClick={() => fetchReport(week)}
          disabled={loading}
          variant="outline"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Load"}
        </Button>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-gray-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading report…
        </div>
      )}

      {!loading && report && (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard
              label="Avg Daily Calories"
              value={Math.round(report.summary.avg_daily_calories ?? 0)}
              sub="kcal / day"
            />
            <StatCard
              label="Goal Achievement"
              value={`${Math.round(report.summary.goal_achievement_percent ?? 0)}%`}
              sub={`Goal: ${report.summary.calorie_goal} kcal`}
              accent={
                (report.summary.goal_achievement_percent ?? 0) >= 80
                  ? "!bg-green-50 !border-green-100"
                  : ""
              }
            />
            <StatCard
              label="Days Logged"
              value={report.summary.days_logged}
              sub="this week"
            />
            <StatCard
              label="Week"
              value={report.week}
            />
          </div>

          {/* Bar chart */}
          {chartData.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">
                  Daily Calories
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart
                    data={chartData}
                    margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 11, fill: "#9ca3af" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#9ca3af" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar
                      dataKey="calories"
                      name="Calories"
                      fill="#22c55e"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Daily breakdown table */}
          {report.daily_breakdown.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">
                  Daily Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 pb-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-gray-100 bg-gray-50">
                        {["Date", "Calories", "Protein", "Carbs", "Fats"].map(
                          (h) => (
                            <th
                              key={h}
                              className="px-4 py-2.5 text-left font-semibold text-gray-500"
                            >
                              {h}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {report.daily_breakdown.map((row, i) => (
                        <tr
                          key={i}
                          className="border-b border-gray-50 hover:bg-gray-50 transition-colors"
                        >
                          <td className="px-4 py-2.5 font-medium text-gray-700">
                            {fmtShortDate(row.date)}
                          </td>
                          <td className="px-4 py-2.5 text-gray-600">
                            {Math.round(row.calories)} kcal
                          </td>
                          <td className="px-4 py-2.5 text-gray-600">
                            {Math.round(row.protein_g ?? 0)}g
                          </td>
                          <td className="px-4 py-2.5 text-gray-600">
                            {Math.round(row.carbs_g ?? 0)}g
                          </td>
                          <td className="px-4 py-2.5 text-gray-600">
                            {Math.round(row.fats_g ?? 0)}g
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {!loading && !report && (
        <div className="py-12 text-center text-sm text-gray-400">
          Select a week and click &ldquo;Load&rdquo; to view your report.
        </div>
      )}
    </div>
  );
}

// ─── Monthly tab ──────────────────────────────────────────────────────────────

function MonthlyTab() {
  const [month, setMonth] = useState(currentMonth());
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchReport = useCallback(async (m: string) => {
    try {
      setLoading(true);
      const res = await api.get<MonthlyReport>(
        `/reports/monthly?month=${encodeURIComponent(m)}`
      );
      setReport(res.data);
    } catch {
      toast.error("Failed to load monthly report");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReport(month);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const chartData = (report?.daily_breakdown ?? []).map((row) => ({
    day: fmtShortDate(row.date),
    calories: Math.round(row.calories),
  }));

  return (
    <div className="space-y-5">
      {/* Month picker */}
      <div className="flex items-end gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-600">
            Select Month
          </label>
          <Input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-48"
          />
        </div>
        <Button
          onClick={() => fetchReport(month)}
          disabled={loading}
          variant="outline"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Load"}
        </Button>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-gray-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading report…
        </div>
      )}

      {!loading && report && (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard
              label="Total Calories"
              value={Math.round(report.summary.total_calories_consumed ?? 0).toLocaleString()}
              sub="this month"
            />
            <StatCard
              label="Avg Daily Calories"
              value={Math.round(report.summary.avg_daily_calories ?? 0)}
              sub="kcal / day"
            />
            <StatCard
              label="Days Logged"
              value={report.summary.days_logged}
              sub={`of ${report.summary.days_in_month} days`}
            />
            <StatCard
              label="Month"
              value={new Date(report.month + "-01").toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })}
            />
          </div>

          {/* Line chart */}
          {chartData.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">
                  Calorie Trend
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart
                    data={chartData}
                    margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 10, fill: "#9ca3af" }}
                      axisLine={false}
                      tickLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#9ca3af" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="calories"
                      name="Calories"
                      stroke="#22c55e"
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4, fill: "#22c55e" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Daily breakdown table */}
          {report.daily_breakdown.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">
                  Daily Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 pb-0">
                <div className="overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-white">
                      <tr className="border-b border-gray-100 bg-gray-50">
                        {["Date", "Calories", "Protein", "Carbs", "Fats"].map(
                          (h) => (
                            <th
                              key={h}
                              className="px-4 py-2.5 text-left font-semibold text-gray-500"
                            >
                              {h}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {report.daily_breakdown.map((row, i) => (
                        <tr
                          key={i}
                          className="border-b border-gray-50 hover:bg-gray-50 transition-colors"
                        >
                          <td className="px-4 py-2.5 font-medium text-gray-700">
                            {fmtShortDate(row.date)}
                          </td>
                          <td className="px-4 py-2.5 text-gray-600">
                            {Math.round(row.calories)} kcal
                          </td>
                          <td className="px-4 py-2.5 text-gray-600">
                            {Math.round(row.protein_g ?? 0)}g
                          </td>
                          <td className="px-4 py-2.5 text-gray-600">
                            {Math.round(row.carbs_g ?? 0)}g
                          </td>
                          <td className="px-4 py-2.5 text-gray-600">
                            {Math.round(row.fats_g ?? 0)}g
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {!loading && !report && (
        <div className="py-12 text-center text-sm text-gray-400">
          Select a month and click &ldquo;Load&rdquo; to view your report.
        </div>
      )}
    </div>
  );
}

// ─── Progress tab ─────────────────────────────────────────────────────────────

const weightSchema = z.object({
  weight_kg: z.coerce
    .number()
    .positive("Weight must be positive")
    .max(500, "Enter a realistic weight"),
});

type WeightForm = z.infer<typeof weightSchema>;

function ProgressTab() {
  const [fromDate, setFromDate] = useState(sevenDaysAgoStr());
  const [toDate, setToDate] = useState(todayStr());
  const [report, setReport] = useState<ProgressReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [weightSubmitting, setWeightSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<WeightForm>({
    resolver: zodResolver(weightSchema) as Resolver<WeightForm>,
  });

  const fetchReport = useCallback(async (from: string, to: string) => {
    try {
      setLoading(true);
      const res = await api.get<ProgressReport>(
        `/reports/progress?from_date=${from}&to_date=${to}`
      );
      setReport(res.data);
    } catch {
      toast.error("Failed to load progress report");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReport(fromDate, toDate);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function onLogWeight(data: WeightForm) {
    try {
      setWeightSubmitting(true);
      await api.post("/users/weight-logs", { weight_kg: data.weight_kg });
      toast.success(`Logged ${data.weight_kg} kg`);
      reset();
      // Refresh charts to include new weight point
      await fetchReport(fromDate, toDate);
    } catch {
      toast.error("Failed to log weight");
    } finally {
      setWeightSubmitting(false);
    }
  }

  const calorieTrendData = (report?.calorie_trend ?? []).map((p) => ({
    date: fmtShortDate(p.date),
    calories: Math.round(p.calories),
  }));

  const weightTrendData = (report?.weight_trend ?? []).map((p) => ({
    date: fmtShortDate(p.date),
    weight: p.weight_kg,
  }));

  return (
    <div className="space-y-5">
      {/* Date range picker */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-600">From</label>
          <Input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-44"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-600">To</label>
          <Input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-44"
          />
        </div>
        <Button
          onClick={() => fetchReport(fromDate, toDate)}
          disabled={loading}
          variant="outline"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Load"}
        </Button>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-gray-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading progress…
        </div>
      )}

      {!loading && report && (
        <>
          {/* Calorie trend chart */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-green-600" />
                <CardTitle className="text-sm font-semibold text-gray-700">
                  Calorie Trend
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {calorieTrendData.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-400">
                  No calorie data for this period.
                </p>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart
                    data={calorieTrendData}
                    margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: "#9ca3af" }}
                      axisLine={false}
                      tickLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#9ca3af" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="calories"
                      name="Calories"
                      stroke="#22c55e"
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4, fill: "#22c55e" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Weight trend chart */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-blue-600" />
                <CardTitle className="text-sm font-semibold text-gray-700">
                  Weight Trend
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {weightTrendData.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-400">
                  No weight data for this period. Log your weight below.
                </p>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart
                    data={weightTrendData}
                    margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: "#9ca3af" }}
                      axisLine={false}
                      tickLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#9ca3af" }}
                      axisLine={false}
                      tickLine={false}
                      domain={["auto", "auto"]}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="weight"
                      name="Weight (kg)"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      dot={{ r: 3, fill: "#3b82f6" }}
                      activeDot={{ r: 5, fill: "#3b82f6" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {!loading && !report && (
        <div className="py-12 text-center text-sm text-gray-400">
          Select a date range and click &ldquo;Load&rdquo; to view your
          progress.
        </div>
      )}

      {/* Weight log form */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-blue-500" />
            <CardTitle className="text-sm font-semibold text-gray-700">
              Log Today&apos;s Weight
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit(onLogWeight)}
            className="flex items-start gap-3"
          >
            <div className="flex-1 space-y-1">
              <div className="relative">
                <Input
                  type="number"
                  step="0.1"
                  min="1"
                  max="500"
                  placeholder="e.g. 72.5"
                  {...register("weight_kg")}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">
                  kg
                </span>
              </div>
              {errors.weight_kg && (
                <p className="text-xs text-red-500">
                  {errors.weight_kg.message}
                </p>
              )}
            </div>
            <Button type="submit" disabled={weightSubmitting} className="shrink-0">
              {weightSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Log Weight"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">Reports & Analytics</h1>
        <p className="text-sm text-gray-500">
          Track your nutrition trends and progress over time
        </p>
      </div>

      <Tabs defaultValue="weekly">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="weekly" className="flex-1 sm:flex-none">
            <BarChart2 className="h-3.5 w-3.5" />
            Weekly
          </TabsTrigger>
          <TabsTrigger value="monthly" className="flex-1 sm:flex-none">
            <TrendingUp className="h-3.5 w-3.5" />
            Monthly
          </TabsTrigger>
          <TabsTrigger value="progress" className="flex-1 sm:flex-none">
            <Scale className="h-3.5 w-3.5" />
            Progress
          </TabsTrigger>
        </TabsList>

        <TabsContent value="weekly" className="mt-4">
          <WeeklyTab />
        </TabsContent>

        <TabsContent value="monthly" className="mt-4">
          <MonthlyTab />
        </TabsContent>

        <TabsContent value="progress" className="mt-4">
          <ProgressTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
