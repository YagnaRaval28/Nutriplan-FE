"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  Stethoscope,
  MessageCircle,
  ShieldCheck,
  BadgeCheck,
  Clock,
  XCircle,
  User,
  Building2,
  Sparkles,
  ArrowRight,
} from "lucide-react";

import api from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { cn, getInitials } from "@/lib/utils";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DoctorProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  is_email_verified: boolean;
  profile_photo_url?: string;
  doctor_profile?: {
    hospital_name?: string;
    specialization?: string;
    license_number?: string;
    verification_status?: "pending" | "approved" | "rejected";
  };
}

// ─── Verification Status Component ───────────────────────────────────────────

function VerificationStatusCard({
  status,
}: {
  status: "pending" | "approved" | "rejected" | undefined;
}) {
  if (!status) return null;

  const configs = {
    approved: {
      icon: BadgeCheck,
      label: "Verified Professional",
      description: "Your account has been verified and you can access all features.",
      className: "bg-green-50 border-green-200",
      iconClass: "text-green-600",
      badgeClass: "bg-green-100 text-green-700",
    },
    pending: {
      icon: Clock,
      label: "Verification Pending",
      description:
        "Your account is under review. You will be notified once verification is complete.",
      className: "bg-yellow-50 border-yellow-200",
      iconClass: "text-yellow-600",
      badgeClass: "bg-yellow-100 text-yellow-700",
    },
    rejected: {
      icon: XCircle,
      label: "Verification Rejected",
      description:
        "Your verification was rejected. Please contact support for more information.",
      className: "bg-red-50 border-red-200",
      iconClass: "text-red-600",
      badgeClass: "bg-red-100 text-red-700",
    },
  };

  const config = configs[status];
  const Icon = config.icon;

  return (
    <div className={cn("flex items-start gap-3 rounded-xl border p-4", config.className)}>
      <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", config.iconClass)} />
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <p className="font-semibold text-gray-800 text-sm">{config.label}</p>
          <Badge className={cn("text-xs capitalize", config.badgeClass)}>
            {status}
          </Badge>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">{config.description}</p>
      </div>
    </div>
  );
}

// ─── Coming Soon Feature Card ─────────────────────────────────────────────────

function ComingSoonFeature({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-dashed border-gray-200 bg-gray-50/50 p-4">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm border">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div>
        <p className="text-sm font-medium text-gray-700">{title}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Badge className="ml-auto shrink-0 bg-gray-100 text-gray-500 text-xs">
        Coming Soon
      </Badge>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function DoctorPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const [profile, setProfile] = useState<DoctorProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // ── Guard ──
  useEffect(() => {
    if (user && user.role !== "doctor") {
      router.replace("/dashboard");
    }
  }, [user, router]);

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get<DoctorProfile>("/users/profile");
      setProfile(data);
    } catch {
      toast.error("Failed to load profile");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "doctor") fetchProfile();
  }, [user, fetchProfile]);

  if (user?.role !== "doctor") {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-green-500 border-t-transparent" />
      </div>
    );
  }

  const verificationStatus = profile?.doctor_profile?.verification_status;

  return (
    <div className="space-y-8">
      {/* ── Page Header ── */}
      <div className="flex items-center gap-3">
        <Stethoscope className="h-7 w-7 text-green-600" />
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Doctor Portal</h1>
          <p className="text-sm text-muted-foreground">
            Welcome back, Dr. {user?.name}
          </p>
        </div>
      </div>

      {/* ── Top Row: Profile + Quick Action ── */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Profile Card */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-green-600" />
              Your Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {loading ? (
              <div className="flex items-center gap-4">
                <Skeleton className="h-16 w-16 rounded-full" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-4 w-56" />
                  <Skeleton className="h-4 w-32" />
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-4">
                  <Avatar className="h-16 w-16">
                    <AvatarFallback className="bg-purple-100 text-purple-700 text-xl font-bold">
                      {getInitials(profile?.name ?? user?.name ?? "D")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="space-y-1">
                    <p className="text-lg font-semibold text-gray-900">
                      Dr. {profile?.name ?? user?.name}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {profile?.email ?? user?.email}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <Badge className="bg-purple-100 text-purple-700 text-xs capitalize">
                        {profile?.role ?? "doctor"}
                      </Badge>
                      {profile?.is_email_verified && (
                        <Badge className="bg-emerald-100 text-emerald-700 text-xs">
                          Email Verified
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* Doctor-specific info */}
                {profile?.doctor_profile && (
                  <>
                    <Separator />
                    <div className="grid gap-3 sm:grid-cols-2">
                      {profile.doctor_profile.hospital_name && (
                        <div className="flex items-center gap-2 text-sm">
                          <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                          <div>
                            <p className="text-xs text-muted-foreground">Hospital</p>
                            <p className="font-medium text-gray-800">
                              {profile.doctor_profile.hospital_name}
                            </p>
                          </div>
                        </div>
                      )}
                      {profile.doctor_profile.specialization && (
                        <div className="flex items-center gap-2 text-sm">
                          <Stethoscope className="h-4 w-4 text-muted-foreground shrink-0" />
                          <div>
                            <p className="text-xs text-muted-foreground">Specialization</p>
                            <p className="font-medium text-gray-800">
                              {profile.doctor_profile.specialization}
                            </p>
                          </div>
                        </div>
                      )}
                      {profile.doctor_profile.license_number && (
                        <div className="flex items-center gap-2 text-sm">
                          <ShieldCheck className="h-4 w-4 text-muted-foreground shrink-0" />
                          <div>
                            <p className="text-xs text-muted-foreground">License No.</p>
                            <p className="font-medium text-gray-800">
                              {profile.doctor_profile.license_number}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* Verification status */}
                {verificationStatus && (
                  <VerificationStatusCard status={verificationStatus} />
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Quick Action Card */}
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageCircle className="h-4 w-4 text-green-600" />
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between gap-4">
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Connect with patients and manage communications.
              </p>
              <Link href="/messages">
                <Button className="w-full bg-green-600 hover:bg-green-700 gap-2">
                  <MessageCircle className="h-4 w-4" />
                  Message a Patient
                  <ArrowRight className="ml-auto h-4 w-4" />
                </Button>
              </Link>
            </div>
            <div className="rounded-lg bg-purple-50 border border-purple-100 p-3">
              <p className="text-xs font-medium text-purple-800">
                Need help getting started?
              </p>
              <p className="mt-0.5 text-xs text-purple-600">
                Reach out to our support team or check the documentation for onboarding guidance.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Coming Soon Section ── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-green-600" />
              Full Patient Management Portal
            </CardTitle>
            <Badge className="bg-blue-100 text-blue-700 text-xs">Next Release</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border-2 border-dashed border-green-200 bg-gradient-to-br from-green-50 to-emerald-50/30 p-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-green-100">
              <Stethoscope className="h-7 w-7 text-green-600" />
            </div>
            <h2 className="text-lg font-bold text-gray-900">
              We are building something great for you
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              Dr. {user?.name}, the full patient management portal is currently
              under development and will be available in the next major release. You
              will be able to manage patient records, prescribe nutrition plans, and
              track clinical outcomes — all in one place.
            </p>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-green-100 px-4 py-1.5 text-xs font-medium text-green-700">
              <Clock className="h-3.5 w-3.5" />
              Expected in the upcoming release
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Planned Features
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <ComingSoonFeature
                icon={User}
                title="Patient Records"
                description="View and manage your patients' health data, nutrition plans, and history."
              />
              <ComingSoonFeature
                icon={ClipboardIcon}
                title="Clinical Prescriptions"
                description="Prescribe diet and nutrition plans directly linked to diagnosis."
              />
              <ComingSoonFeature
                icon={ChartIcon}
                title="Progress Analytics"
                description="Track patients' health metrics and nutritional outcomes over time."
              />
              <ComingSoonFeature
                icon={MessageCircle}
                title="In-app Consultations"
                description="Conduct video or chat consultations with patients within the portal."
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Inline Icon Components (to avoid adding unneeded icon imports) ────────────

function ClipboardIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M12 11h4" />
      <path d="M12 16h4" />
      <path d="M8 11h.01" />
      <path d="M8 16h.01" />
    </svg>
  );
}

function ChartIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="18" x2="18" y1="20" y2="10" />
      <line x1="12" x2="12" y1="20" y2="4" />
      <line x1="6" x2="6" y1="20" y2="14" />
    </svg>
  );
}

