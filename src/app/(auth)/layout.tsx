import type { Metadata } from "next";
import { Leaf } from "lucide-react";

export const metadata: Metadata = {
  title: "NutriPlan AI — Account",
  description: "Sign in or create your NutriPlan AI account.",
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex">
      {/* Left panel — brand */}
      <div className="hidden lg:flex lg:w-1/2 bg-green-500 flex-col items-center justify-center p-12 relative overflow-hidden">
        {/* Decorative circles */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-green-400 rounded-full opacity-40" />
        <div className="absolute -bottom-32 -right-16 w-80 h-80 bg-green-600 rounded-full opacity-30" />
        <div className="absolute top-1/2 left-1/4 w-48 h-48 bg-green-300 rounded-full opacity-20" />

        <div className="relative z-10 text-white text-center max-w-md">
          <div className="flex items-center justify-center gap-3 mb-8">
            <div className="bg-white rounded-xl p-3 shadow-lg">
              <Leaf className="h-8 w-8 text-green-500" />
            </div>
            <span className="text-3xl font-bold tracking-tight">NutriPlan AI</span>
          </div>

          <h1 className="text-4xl font-extrabold leading-tight mb-4">
            Eat Smart.<br />Live Better.
          </h1>

          <p className="text-green-100 text-lg leading-relaxed mb-10">
            Your AI-powered companion for personalized meal plans, calorie tracking,
            and evidence-based nutrition guidance — built just for you.
          </p>

          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/20">
              <div className="text-2xl font-bold">500+</div>
              <div className="text-green-100 text-sm mt-1">Recipes</div>
            </div>
            <div className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/20">
              <div className="text-2xl font-bold">AI</div>
              <div className="text-green-100 text-sm mt-1">Meal Plans</div>
            </div>
            <div className="bg-white/10 backdrop-blur rounded-xl p-4 border border-white/20">
              <div className="text-2xl font-bold">100%</div>
              <div className="text-green-100 text-sm mt-1">Personalised</div>
            </div>
          </div>
        </div>
      </div>

      {/* Right panel — form area */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 bg-white">
        {/* Mobile brand header */}
        <div className="flex lg:hidden items-center gap-2 mb-8">
          <div className="bg-green-500 rounded-lg p-2">
            <Leaf className="h-5 w-5 text-white" />
          </div>
          <span className="text-xl font-bold text-gray-900">NutriPlan AI</span>
        </div>

        <div className="w-full max-w-md">
          {children}
        </div>

        <p className="mt-8 text-xs text-gray-400 text-center">
          &copy; {new Date().getFullYear()} NutriPlan AI. All rights reserved.
        </p>
      </div>
    </div>
  );
}
