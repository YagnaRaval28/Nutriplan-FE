"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Brain, BarChart3, Users, Shield, ChefHat, Activity } from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50">
      <nav className="border-b bg-white/80 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
              <ChefHat className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl text-gray-900">NutriPlan AI</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login"><Button variant="ghost">Login</Button></Link>
            <Link href="/register"><Button className="bg-green-500 hover:bg-green-600">Get Started</Button></Link>
          </div>
        </div>
      </nav>

      <section className="max-w-7xl mx-auto px-4 py-24 text-center">
        <Badge className="mb-4 bg-green-100 text-green-700 hover:bg-green-100">AI-Powered Nutrition Platform</Badge>
        <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6 leading-tight">
          Your Personalized<br /><span className="text-green-500">Diet & Recipe</span> AI
        </h1>
        <p className="text-xl text-gray-500 max-w-2xl mx-auto mb-10">
          Track calories, generate AI recipes, connect with dieticians, and hit your health goals — all in one place.
        </p>
        <div className="flex gap-4 justify-center">
          <Link href="/register"><Button size="lg" className="bg-green-500 hover:bg-green-600 px-8">Start for Free</Button></Link>
          <Link href="/login"><Button size="lg" variant="outline" className="px-8">Sign In</Button></Link>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 py-16">
        <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">Everything you need to eat right</h2>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            { icon: Brain, title: "AI Recipe Generation", desc: "LangGraph-powered recipes tailored to your health profile, goals, and dietary restrictions.", color: "text-purple-500", bg: "bg-purple-50" },
            { icon: BarChart3, title: "Calorie & Macro Tracking", desc: "Log meals from 150+ Indian & international foods. Track calories, protein, carbs, and fats daily.", color: "text-blue-500", bg: "bg-blue-50" },
            { icon: Users, title: "Dietician Connect", desc: "Get personalized diet plans from verified dieticians. Real-time messaging and progress tracking.", color: "text-green-500", bg: "bg-green-50" },
            { icon: Activity, title: "Progress Reports", desc: "Weekly and monthly reports with calorie trends, weight logs, and goal achievement analytics.", color: "text-orange-500", bg: "bg-orange-50" },
            { icon: ChefHat, title: "Meal Plans", desc: "AI-generated 7-day meal plans based on your TDEE, food preferences, and health conditions.", color: "text-rose-500", bg: "bg-rose-50" },
            { icon: Shield, title: "Doctor Integration", desc: "Doctors can suggest medical diets for patients. Verified professional network.", color: "text-indigo-500", bg: "bg-indigo-50" },
          ].map(({ icon: Icon, title, desc, color, bg }) => (
            <div key={title} className="bg-white rounded-2xl p-6 border shadow-sm hover:shadow-md transition-shadow">
              <div className={`w-12 h-12 ${bg} rounded-xl flex items-center justify-center mb-4`}>
                <Icon className={`w-6 h-6 ${color}`} />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">{title}</h3>
              <p className="text-gray-500 text-sm">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 py-16 text-center">
        <div className="bg-green-500 rounded-3xl p-12">
          <h2 className="text-3xl font-bold text-white mb-4">Ready to transform your diet?</h2>
          <p className="text-green-100 mb-8">Join thousands tracking their nutrition with AI-powered insights.</p>
          <Link href="/register"><Button size="lg" className="bg-white text-green-600 hover:bg-green-50 px-10">Get Started Free</Button></Link>
        </div>
      </section>

      <footer className="border-t py-8 text-center text-gray-400 text-sm">
        © 2026 NutriPlan AI. Built with FastAPI + LangGraph + Next.js.
      </footer>
    </div>
  );
}
