"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  CreditCard,
  Zap,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  ReceiptText,
  Crown,
  ShieldCheck,
} from "lucide-react";

import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { readSessionCache, writeSessionCache } from "@/lib/view-cache";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";

// ─── Types ─────────────────────────────────────────────────────────────────────

interface PlanFeature {
  text: string;
}

interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  currency: string;
  interval: "month" | "year" | "one_time";
  features: PlanFeature[] | string[];
  is_free: boolean;
  description?: string;
}

interface SubscriptionStatus {
  plan_id: string | null;
  plan_name: string;
  status: "active" | "inactive" | "cancelled" | "trialing" | "past_due";
  ai_recipes_remaining: number | null;
  ai_recipes_limit: number | null;
  cancel_at_period_end: boolean;
  current_period_end?: string;
}

interface PaymentHistory {
  id: string;
  amount: number;
  currency: string;
  status: "succeeded" | "failed" | "pending" | "refunded";
  paid_at: string;
  description?: string;
}

interface SubscriptionsCache {
  plans: SubscriptionPlan[];
  status: SubscriptionStatus | null;
  payments: PaymentHistory[];
}

const SUBSCRIPTIONS_CACHE_KEY = "subscriptions-view-cache";
const SUBSCRIPTIONS_CACHE_TTL_MS = 5 * 60 * 1000;

// ─── Helpers ───────────────────────────────────────────────────────────────────

function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function statusBadgeClass(
  status: SubscriptionStatus["status"] | PaymentHistory["status"]
): string {
  switch (status) {
    case "active":
    case "succeeded":
      return "bg-green-100 text-green-700";
    case "trialing":
      return "bg-blue-100 text-blue-700";
    case "past_due":
    case "failed":
      return "bg-red-100 text-red-700";
    case "cancelled":
    case "refunded":
      return "bg-gray-100 text-gray-600";
    case "pending":
      return "bg-amber-100 text-amber-700";
    case "inactive":
      return "bg-gray-100 text-gray-500";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

function featureText(f: PlanFeature | string): string {
  if (typeof f === "string") return f;
  return f.text;
}

function intervalLabel(interval: SubscriptionPlan["interval"]): string {
  switch (interval) {
    case "month":
      return "/mo";
    case "year":
      return "/yr";
    case "one_time":
      return " once";
    default:
      return "";
  }
}

// ─── Sub-components ────────────────────────────────────────────────────────────

function SkeletonSubscriptions() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-32 w-full rounded-xl" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-64 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function SubscriptionsPage() {
  const [initialCache] = useState<SubscriptionsCache | null>(() =>
    readSessionCache<SubscriptionsCache>(
      SUBSCRIPTIONS_CACHE_KEY,
      SUBSCRIPTIONS_CACHE_TTL_MS
    )
  );
  const [plans, setPlans] = useState<SubscriptionPlan[]>(initialCache?.plans ?? []);
  const [status, setStatus] = useState<SubscriptionStatus | null>(
    initialCache?.status ?? null
  );
  const [payments, setPayments] = useState<PaymentHistory[]>(
    initialCache?.payments ?? []
  );
  const [loading, setLoading] = useState(!initialCache);

  const [upgrading, setUpgrading] = useState<string | null>(null); // plan_id being processed
  const [cancelling, setCancelling] = useState(false);
  const [cancelDlgOpen, setCancelDlgOpen] = useState(false);

  // ── Fetch all data ──────────────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    try {
      if (!initialCache) {
        setLoading(true);
      }
      const [plansRes, statusRes, paymentsRes] = await Promise.allSettled([
        api.get<SubscriptionPlan[]>("/subscriptions/plans"),
        api.get<SubscriptionStatus>("/subscriptions/status"),
        api.get<PaymentHistory[]>("/subscriptions/payments/history"),
      ]);

      const nextPlans =
        plansRes.status === "fulfilled"
          ? plansRes.value.data ?? []
          : initialCache?.plans ?? [];
      const nextStatus =
        statusRes.status === "fulfilled"
          ? statusRes.value.data
          : initialCache?.status ?? null;
      const nextPayments =
        paymentsRes.status === "fulfilled"
          ? paymentsRes.value.data ?? []
          : initialCache?.payments ?? [];

      setPlans(nextPlans);
      setStatus(nextStatus);
      setPayments(nextPayments);

      if (
        plansRes.status === "fulfilled" ||
        statusRes.status === "fulfilled" ||
        paymentsRes.status === "fulfilled"
      ) {
        writeSessionCache(SUBSCRIPTIONS_CACHE_KEY, {
          plans: nextPlans,
          status: nextStatus,
          payments: nextPayments,
        });
      }
    } catch {
      toast.error("Failed to load subscription data");
    } finally {
      setLoading(false);
    }
  }, [initialCache]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // ── Subscribe / upgrade ─────────────────────────────────────────────────────
  async function handleSubscribe(plan: SubscriptionPlan) {
    try {
      setUpgrading(plan.id);
      const res = await api.post<{ checkout_url?: string; message?: string }>(
        "/subscriptions/create",
        { plan_id: plan.id }
      );

      if (res.data.checkout_url) {
        // Paid plan — redirect to Stripe / payment gateway
        window.location.href = res.data.checkout_url;
      } else {
        toast.success(res.data.message ?? "Subscription updated successfully");
        await fetchAll();
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail ?? "Failed to update subscription";
      toast.error(msg);
    } finally {
      setUpgrading(null);
    }
  }

  // ── Cancel subscription ─────────────────────────────────────────────────────
  async function handleCancel() {
    try {
      setCancelling(true);
      await api.delete("/subscriptions/cancel");
      toast.success(
        "Subscription cancelled. You'll retain access until the end of the billing period."
      );
      setCancelDlgOpen(false);
      await fetchAll();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail ?? "Failed to cancel subscription";
      toast.error(msg);
    } finally {
      setCancelling(false);
    }
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  if (loading) return <SkeletonSubscriptions />;

  const isCurrent = (planId: string) => status?.plan_id === planId;
  const isAlreadyCancelling = status?.cancel_at_period_end ?? false;

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">Subscription & Billing</h1>
        <p className="text-sm text-gray-500">
          Manage your plan, features, and payment history
        </p>
      </div>

      {/* ── Cancel-at-period-end warning ──────────────────────────────────── */}
      {isAlreadyCancelling && status?.current_period_end && (
        <Alert className="border-amber-200 bg-amber-50">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertDescription className="text-amber-800 text-sm">
            Your subscription is set to cancel on{" "}
            <strong>{formatDate(status.current_period_end)}</strong>. You
            will retain access until that date.
          </AlertDescription>
        </Alert>
      )}

      {/* ── Current plan card ──────────────────────────────────────────────── */}
      {status && (
        <Card className="border border-gray-100 shadow-sm">
          <CardHeader className="pb-2 pt-5 px-5">
            <CardTitle className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Crown className="h-4 w-4 text-amber-500" />
              Current Plan
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-bold text-gray-900">
                    {status.plan_name}
                  </h2>
                  <Badge
                    className={cn(
                      "capitalize text-xs",
                      statusBadgeClass(status.status)
                    )}
                  >
                    {status.status.replace("_", " ")}
                  </Badge>
                  {isAlreadyCancelling && (
                    <Badge className="bg-amber-100 text-amber-700 text-xs">
                      Cancels at period end
                    </Badge>
                  )}
                </div>
                {status.current_period_end && (
                  <p className="text-xs text-gray-400 mt-1">
                    {isAlreadyCancelling ? "Access until" : "Renews on"}{" "}
                    {formatDate(status.current_period_end)}
                  </p>
                )}
              </div>

              {/* Cancel button */}
              {!isAlreadyCancelling &&
                status.status === "active" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300 shrink-0"
                    onClick={() => setCancelDlgOpen(true)}
                  >
                    Cancel Subscription
                  </Button>
                )}
            </div>

            <Separator />

            {/* AI recipes usage */}
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-purple-50">
                <Zap className="h-5 w-5 text-purple-600" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-medium text-gray-700">
                    AI Recipes Remaining
                  </p>
                  <p className="text-sm font-bold text-gray-900">
                    {status.ai_recipes_remaining ?? "Unlimited"}
                    {(status.ai_recipes_limit ?? 0) > 0 && (
                      <span className="text-gray-400 font-normal">
                        {" "}
                        / {status.ai_recipes_limit}
                      </span>
                    )}
                  </p>
                </div>
                {(status.ai_recipes_limit ?? 0) > 0 ? (
                  <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-purple-500 transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          ((status.ai_recipes_remaining ?? 0) /
                            (status.ai_recipes_limit ?? 1)) *
                            100
                        )}%`,
                      }}
                    />
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">Unlimited</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Plans grid ─────────────────────────────────────────────────────── */}
      <div>
        <h2 className="text-base font-semibold text-gray-800 mb-4">
          Available Plans
        </h2>

        {plans.length === 0 ? (
          <Card>
            <CardContent className="flex items-center justify-center py-10 text-sm text-gray-400">
              No plans available.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {plans.map((plan) => {
              const current = isCurrent(plan.id);
              const isBusy = upgrading === plan.id;

              return (
                <Card
                  key={plan.id}
                  className={cn(
                    "relative flex flex-col border transition-shadow",
                    current
                      ? "border-green-400 shadow-md shadow-green-50"
                      : "border-gray-100 hover:shadow-sm"
                  )}
                >
                  {current && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge className="bg-green-500 text-white text-xs px-3 shadow">
                        <CheckCircle2 className="h-3 w-3" />
                        Current Plan
                      </Badge>
                    </div>
                  )}

                  <CardHeader className="pt-6 pb-2 px-5">
                    <div className="flex items-center gap-2">
                      <div
                        className={cn(
                          "flex h-8 w-8 items-center justify-center rounded-lg",
                          plan.is_free
                            ? "bg-gray-100"
                            : "bg-gradient-to-br from-amber-400 to-orange-500"
                        )}
                      >
                        {plan.is_free ? (
                          <ShieldCheck className="h-4 w-4 text-gray-500" />
                        ) : (
                          <Crown className="h-4 w-4 text-white" />
                        )}
                      </div>
                      <CardTitle className="text-sm font-bold text-gray-900">
                        {plan.name}
                      </CardTitle>
                    </div>

                    {/* Price */}
                    <div className="mt-3">
                      {plan.is_free || plan.price === 0 ? (
                        <p className="text-2xl font-bold text-gray-900">Free</p>
                      ) : (
                        <p className="text-2xl font-bold text-gray-900">
                          {formatCurrency(plan.price, plan.currency)}
                          <span className="text-sm font-normal text-gray-400">
                            {intervalLabel(plan.interval)}
                          </span>
                        </p>
                      )}
                    </div>

                    {plan.description && (
                      <p className="text-xs text-gray-500 mt-1">
                        {plan.description}
                      </p>
                    )}
                  </CardHeader>

                  <CardContent className="flex-1 flex flex-col px-5 pb-5 space-y-4">
                    <Separator />

                    {/* Features */}
                    <ul className="flex-1 space-y-2">
                      {(plan.features ?? []).map((f, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm">
                          <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
                          <span className="text-gray-700">{featureText(f)}</span>
                        </li>
                      ))}
                    </ul>

                    {/* CTA */}
                    {current ? (
                      <Button
                        disabled
                        variant="outline"
                        className="w-full border-green-300 text-green-600"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Current Plan
                      </Button>
                    ) : (
                      <Button
                        className={cn(
                          "w-full",
                          plan.is_free
                            ? ""
                            : "bg-amber-500 hover:bg-amber-600 text-white border-0"
                        )}
                        variant={plan.is_free ? "outline" : "default"}
                        onClick={() => handleSubscribe(plan)}
                        disabled={isBusy || !!upgrading}
                      >
                        {isBusy ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Processing…
                          </>
                        ) : plan.is_free ? (
                          "Switch to Free"
                        ) : (
                          <>
                            <Crown className="h-4 w-4" />
                            Upgrade
                          </>
                        )}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Payment history ─────────────────────────────────────────────────── */}
      <div>
        <h2 className="text-base font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <ReceiptText className="h-4 w-4 text-gray-500" />
          Payment History
        </h2>

        <Card className="border border-gray-100 shadow-sm overflow-hidden">
          {payments.length === 0 ? (
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <CreditCard className="h-10 w-10 text-gray-200" />
              <p className="text-sm text-gray-400">No payment records yet.</p>
            </CardContent>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left text-xs font-semibold text-gray-500 px-5 py-3 uppercase tracking-wide">
                      Description
                    </th>
                    <th className="text-right text-xs font-semibold text-gray-500 px-5 py-3 uppercase tracking-wide">
                      Amount
                    </th>
                    <th className="text-center text-xs font-semibold text-gray-500 px-5 py-3 uppercase tracking-wide">
                      Status
                    </th>
                    <th className="text-right text-xs font-semibold text-gray-500 px-5 py-3 uppercase tracking-wide">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {payments.map((p, idx) => (
                    <tr
                      key={p.id}
                      className={cn(
                        "transition-colors hover:bg-gray-50",
                        idx % 2 === 0 ? "bg-white" : "bg-gray-50/40"
                      )}
                    >
                      <td className="px-5 py-3 text-gray-700">
                        {p.description ?? "Subscription payment"}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-gray-900">
                        {formatCurrency(p.amount, p.currency)}
                      </td>
                      <td className="px-5 py-3 text-center">
                        <Badge
                          className={cn(
                            "capitalize text-xs",
                            statusBadgeClass(p.status)
                          )}
                        >
                          {p.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-right text-gray-500">
                        {formatDate(p.paid_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* ── Cancel confirmation dialog ──────────────────────────────────────── */}
      <Dialog open={cancelDlgOpen} onOpenChange={setCancelDlgOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Cancel Subscription?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <p className="text-sm text-gray-600">
              Are you sure you want to cancel your{" "}
              <strong>{status?.plan_name}</strong> subscription?
            </p>
            <ul className="space-y-2 text-sm text-gray-500">
              <li className="flex items-start gap-2">
                <span className="text-gray-400 mt-0.5">•</span>
                Your subscription will remain active until the end of your
                current billing period.
              </li>
              <li className="flex items-start gap-2">
                <span className="text-gray-400 mt-0.5">•</span>
                After that, you will lose access to premium features and AI
                recipe generation.
              </li>
              <li className="flex items-start gap-2">
                <span className="text-gray-400 mt-0.5">•</span>
                You can re-subscribe at any time.
              </li>
            </ul>

            <div className="flex gap-2 justify-end pt-2">
              <Button
                variant="outline"
                onClick={() => setCancelDlgOpen(false)}
                disabled={cancelling}
              >
                Keep Subscription
              </Button>
              <Button
                variant="destructive"
                onClick={handleCancel}
                disabled={cancelling}
              >
                {cancelling ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Cancelling…
                  </>
                ) : (
                  "Yes, Cancel"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
