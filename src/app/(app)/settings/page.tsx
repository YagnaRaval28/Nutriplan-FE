"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { User, Lock, LogOut, Loader2 } from "lucide-react";

import api from "@/lib/api";
import { useAuthStore } from "@/store/auth";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

// ─── Schemas ──────────────────────────────────────────────────────────────────

const nameSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
});

const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required"),
    new_password: z.string().min(8, "Password must be at least 8 characters"),
    confirm_password: z.string(),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

type NameForm = z.infer<typeof nameSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;


// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const logout = useAuthStore((s) => s.logout);

  const [nameSaving, setNameSaving] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);

  const {
    register: regName,
    handleSubmit: handleName,
    formState: { errors: nameErrors },
  } = useForm<NameForm>({
    resolver: zodResolver(nameSchema),
    defaultValues: { name: user?.name ?? "" },
  });

  const {
    register: regPw,
    handleSubmit: handlePw,
    reset: resetPw,
    formState: { errors: pwErrors },
  } = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
  });

  async function onSaveName(data: NameForm) {
    try {
      setNameSaving(true);
      await api.put("/users/profile", { name: data.name });
      updateUser({ name: data.name });
      toast.success("Name updated");
    } catch {
      toast.error("Failed to update name");
    } finally {
      setNameSaving(false);
    }
  }

  async function onChangePassword(data: PasswordForm) {
    try {
      setPwSaving(true);
      await api.put("/users/change-password", {
        current_password: data.current_password,
        new_password: data.new_password,
      });
      toast.success("Password changed successfully");
      resetPw();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? "Failed to change password";
      toast.error(msg);
    } finally {
      setPwSaving(false);
    }
  }

  function handleLogout() {
    logout();
    router.push("/login");
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500">Manage your account preferences</p>
      </div>

      {/* Display Name */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-gray-700">
            <User className="h-4 w-4" />
            Display Name
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleName(onSaveName)} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs text-gray-600">Full Name</Label>
              <Input placeholder="Your name" {...regName("name")} />
              {nameErrors.name && (
                <p className="text-xs text-red-500">{nameErrors.name.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-gray-600">Email</Label>
              <Input value={user?.email ?? ""} disabled className="bg-gray-50 text-gray-500" />
              <p className="text-xs text-gray-400">Email cannot be changed</p>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-gray-600">Role</Label>
              <Input value={user?.role ?? ""} disabled className="bg-gray-50 text-gray-500 capitalize" />
            </div>
            <Button type="submit" disabled={nameSaving} size="sm">
              {nameSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Name"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-gray-700">
            <Lock className="h-4 w-4" />
            Change Password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePw(onChangePassword)} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs text-gray-600">Current Password</Label>
              <Input type="password" placeholder="Your current password" {...regPw("current_password")} />
              {pwErrors.current_password && (
                <p className="text-xs text-red-500">{pwErrors.current_password.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-gray-600">New Password</Label>
              <Input type="password" placeholder="Min 8 characters" {...regPw("new_password")} />
              {pwErrors.new_password && (
                <p className="text-xs text-red-500">{pwErrors.new_password.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-gray-600">Confirm Password</Label>
              <Input type="password" placeholder="Repeat new password" {...regPw("confirm_password")} />
              {pwErrors.confirm_password && (
                <p className="text-xs text-red-500">{pwErrors.confirm_password.message}</p>
              )}
            </div>
            <Button type="submit" disabled={pwSaving} size="sm" variant="outline">
              {pwSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Change Password"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Separator />

      {/* Danger zone */}
      <Card className="border-red-100">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-red-600">
            <LogOut className="h-4 w-4" />
            Sign Out
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500 mb-3">
            You will be signed out of your account on this device.
          </p>
          <Button variant="destructive" size="sm" onClick={handleLogout}>
            Sign Out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
