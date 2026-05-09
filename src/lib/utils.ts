import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatNumber(n: number, decimals = 1) {
  return Number(n).toFixed(decimals);
}

export function getRoleDashboard(role: string) {
  if (role === "admin") return "/admin";
  if (role === "dietician") return "/dietician";
  if (role === "doctor") return "/doctor";
  return "/dashboard";
}

export function getInitials(name: string) {
  return name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
}

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"];
export const ACTIVITY_LEVELS = [
  { value: "sedentary", label: "Sedentary (desk job, no exercise)" },
  { value: "light", label: "Lightly Active (1-3 days/week)" },
  { value: "moderate", label: "Moderately Active (3-5 days/week)" },
  { value: "active", label: "Very Active (6-7 days/week)" },
  { value: "very_active", label: "Extra Active (physical job + gym)" },
];
export const HEALTH_GOALS = [
  { value: "lose_weight", label: "Lose Weight" },
  { value: "maintain", label: "Maintain Weight" },
  { value: "gain_weight", label: "Gain Weight" },
  { value: "build_muscle", label: "Build Muscle" },
];
export const DIET_TYPES = [
  { value: "vegetarian", label: "Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "non_vegetarian", label: "Non-Vegetarian" },
  { value: "eggetarian", label: "Eggetarian" },
  { value: "keto", label: "Keto" },
  { value: "paleo", label: "Paleo" },
];
