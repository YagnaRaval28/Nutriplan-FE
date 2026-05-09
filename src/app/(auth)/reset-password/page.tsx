"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Lock, Eye, EyeOff, ArrowLeft, ShieldCheck, AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import api from "@/lib/api";

const resetSchema = z
  .object({
    new_password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Must contain at least one uppercase letter")
      .regex(/[0-9]/, "Must contain at least one number"),
    confirm_password: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

type ResetFormData = z.infer<typeof resetSchema>;

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ResetFormData>({
    resolver: zodResolver(resetSchema),
    defaultValues: { new_password: "", confirm_password: "" },
  });

  const passwordValue = watch("new_password");

  const passwordRules = [
    { label: "At least 8 characters", met: (passwordValue?.length ?? 0) >= 8 },
    { label: "One uppercase letter", met: /[A-Z]/.test(passwordValue || "") },
    { label: "One number", met: /[0-9]/.test(passwordValue || "") },
  ];

  // No token in URL — show error state
  if (!token) {
    return (
      <Card className="border-0 shadow-xl shadow-gray-100">
        <CardContent className="pt-10 pb-10 flex flex-col items-center text-center gap-4">
          <div className="bg-red-100 rounded-full p-4">
            <AlertTriangle className="h-10 w-10 text-red-500" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Invalid reset link</h2>
            <p className="text-gray-500 text-sm max-w-xs">
              This password reset link is missing or malformed. Please request a new one.
            </p>
          </div>
          <Link
            href="/forgot-password"
            className="inline-block mt-2 bg-green-500 hover:bg-green-600 text-white font-semibold px-5 py-2.5 rounded-lg text-sm transition-colors"
          >
            Request new link
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (success) {
    return (
      <Card className="border-0 shadow-xl shadow-gray-100">
        <CardContent className="pt-10 pb-10 flex flex-col items-center text-center gap-4">
          <div className="bg-green-100 rounded-full p-4">
            <ShieldCheck className="h-10 w-10 text-green-500" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Password updated!</h2>
            <p className="text-gray-500 text-sm max-w-xs">
              Your password has been successfully reset. You can now sign in with your new password.
            </p>
          </div>
          <Button
            onClick={() => router.push("/login")}
            className="mt-2 bg-green-500 hover:bg-green-600 text-white font-semibold"
          >
            Go to sign in
          </Button>
        </CardContent>
      </Card>
    );
  }

  const onSubmit = async (data: ResetFormData) => {
    setIsLoading(true);
    try {
      await api.post("/auth/reset-password", {
        token,
        new_password: data.new_password,
      });
      setSuccess(true);
      toast.success("Password reset successfully!");
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string; message?: string } } };
      const message =
        error?.response?.data?.detail ||
        error?.response?.data?.message ||
        "Failed to reset password. The link may have expired.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="border-0 shadow-xl shadow-gray-100">
      <CardHeader className="space-y-1 pb-6">
        <CardTitle className="text-2xl font-bold text-gray-900">Set new password</CardTitle>
        <CardDescription className="text-gray-500">
          Choose a strong password for your NutriPlan AI account
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {/* New Password */}
          <div className="space-y-1.5">
            <Label htmlFor="new_password" className="text-sm font-medium text-gray-700">
              New password
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                id="new_password"
                type={showPassword ? "text" : "password"}
                placeholder="Create a strong password"
                autoComplete="new-password"
                className={`pl-10 pr-10 h-11 ${errors.new_password ? "border-red-500 focus-visible:ring-red-500" : "focus-visible:ring-green-500"}`}
                {...register("new_password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {/* Password strength hints */}
            {passwordValue && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                {passwordRules.map((rule) => (
                  <span
                    key={rule.label}
                    className={`text-xs flex items-center gap-1 ${rule.met ? "text-green-600" : "text-gray-400"}`}
                  >
                    <span
                      className={`inline-block h-1.5 w-1.5 rounded-full ${rule.met ? "bg-green-500" : "bg-gray-300"}`}
                    />
                    {rule.label}
                  </span>
                ))}
              </div>
            )}
            {errors.new_password && (
              <p className="text-xs text-red-500">{errors.new_password.message}</p>
            )}
          </div>

          {/* Confirm Password */}
          <div className="space-y-1.5">
            <Label htmlFor="confirm_password" className="text-sm font-medium text-gray-700">
              Confirm new password
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                id="confirm_password"
                type={showConfirm ? "text" : "password"}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
                className={`pl-10 pr-10 h-11 ${errors.confirm_password ? "border-red-500 focus-visible:ring-red-500" : "focus-visible:ring-green-500"}`}
                {...register("confirm_password")}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                aria-label={showConfirm ? "Hide password" : "Show password"}
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.confirm_password && (
              <p className="text-xs text-red-500">{errors.confirm_password.message}</p>
            )}
          </div>

          {/* Submit */}
          <Button
            type="submit"
            disabled={isLoading}
            className="w-full h-11 bg-green-500 hover:bg-green-600 text-white font-semibold rounded-lg transition-colors mt-2"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Updating password…
              </>
            ) : (
              "Reset password"
            )}
          </Button>
        </form>

        <div className="mt-6 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-green-600 font-medium transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <Card className="border-0 shadow-xl shadow-gray-100">
          <CardContent className="pt-10 pb-10 flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-green-500" />
          </CardContent>
        </Card>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
