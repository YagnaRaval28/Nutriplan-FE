"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2, CheckCircle2, XCircle, ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";

import api from "@/lib/api";

type VerifyState = "loading" | "success" | "error" | "no-token";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [state, setState] = useState<VerifyState>(token ? "loading" : "no-token");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const hasVerified = useRef(false);

  useEffect(() => {
    if (!token || hasVerified.current) return;
    hasVerified.current = true;

    const verify = async () => {
      try {
        await api.post("/auth/verify-email", { token });
        setState("success");
      } catch (err: unknown) {
        const error = err as { response?: { data?: { detail?: string; message?: string } } };
        const message =
          error?.response?.data?.detail ||
          error?.response?.data?.message ||
          "Verification failed. The link may have expired or already been used.";
        setErrorMessage(message);
        setState("error");
      }
    };

    verify();
  }, [token]);

  // Loading state
  if (state === "loading") {
    return (
      <Card className="border-0 shadow-xl shadow-gray-100">
        <CardContent className="pt-12 pb-12 flex flex-col items-center text-center gap-5">
          <div className="bg-green-50 rounded-full p-5">
            <Loader2 className="h-10 w-10 animate-spin text-green-500" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Verifying your email…</h2>
            <p className="text-gray-500 text-sm">
              Please wait while we confirm your email address.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Success state
  if (state === "success") {
    return (
      <Card className="border-0 shadow-xl shadow-gray-100">
        <CardContent className="pt-12 pb-12 flex flex-col items-center text-center gap-5">
          <div className="bg-green-100 rounded-full p-5">
            <CheckCircle2 className="h-10 w-10 text-green-500" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Email verified!</h2>
            <p className="text-gray-500 text-sm max-w-xs">
              Your email address has been successfully verified. Your account is now active — sign in to get started.
            </p>
          </div>
          <Link href="/login">
            <Button className="mt-2 bg-green-500 hover:bg-green-600 text-white font-semibold gap-2">
              Sign in to NutriPlan AI
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  // No token state
  if (state === "no-token") {
    return (
      <Card className="border-0 shadow-xl shadow-gray-100">
        <CardContent className="pt-12 pb-12 flex flex-col items-center text-center gap-5">
          <div className="bg-yellow-100 rounded-full p-5">
            <XCircle className="h-10 w-10 text-yellow-500" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Missing verification link</h2>
            <p className="text-gray-500 text-sm max-w-xs">
              No verification token was found. Please use the link we sent to your email. If you need a new link, sign in and request another verification email.
            </p>
          </div>
          <Link
            href="/login"
            className="mt-2 inline-flex items-center gap-1.5 text-sm text-green-600 hover:text-green-700 font-semibold hover:underline"
          >
            Go to sign in
            <ArrowRight className="h-4 w-4" />
          </Link>
        </CardContent>
      </Card>
    );
  }

  // Error state
  return (
    <Card className="border-0 shadow-xl shadow-gray-100">
      <CardContent className="pt-12 pb-12 flex flex-col items-center text-center gap-5">
        <div className="bg-red-100 rounded-full p-5">
          <XCircle className="h-10 w-10 text-red-500" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Verification failed</h2>
          <p className="text-gray-500 text-sm max-w-xs">
            {errorMessage || "Something went wrong. The link may have expired or already been used."}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-3 mt-2">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm text-green-600 hover:text-green-700 font-semibold hover:underline"
          >
            Sign in
            <ArrowRight className="h-4 w-4" />
          </Link>
          <span className="text-gray-300 hidden sm:block">|</span>
          <p className="text-xs text-gray-400">
            Need a new link? Sign in and we&apos;ll guide you.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <Card className="border-0 shadow-xl shadow-gray-100">
          <CardContent className="pt-12 pb-12 flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-green-500" />
          </CardContent>
        </Card>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
