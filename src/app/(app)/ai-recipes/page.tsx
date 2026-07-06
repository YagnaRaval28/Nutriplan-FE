"use client";

import { useEffect, useState, useCallback } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Sparkles,
  Loader2,
  ChefHat,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  Calendar,
  Clock,
  Zap,
  Timer,
  Users,
} from "lucide-react";

import api from "@/lib/api";
import { cn } from "@/lib/utils";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// ─── Types matching actual backend response ───────────────────────────────────

interface Ingredient {
  name: string;
  quantity: number;
  unit: string;
}

interface NutritionPerServing {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  fiber_g: number;
}

interface GeneratedRecipe {
  recipe_id: string;
  title: string;
  description: string;
  ingredients: Ingredient[];
  steps: string[];
  cook_time_minutes: number;
  servings: number;
  cuisine: string;
  meal_type: string;
  nutrition_per_serving: NutritionPerServing;
  created_at: string;
  is_saved?: boolean;
}

interface MealPlanDay {
  day: number;
  breakfast: string;
  lunch: string;
  dinner: string;
  snack: string;
}

interface RecipeHistoryItem {
  id: string;
  recipe_title: string;
  recipe_data: GeneratedRecipe;
  nutrition_data: NutritionPerServing | null;
  is_saved: boolean;
  created_at: string;
}

interface SubscriptionStatus {
  ai_recipes_remaining: number | null;
  plan_name: string;
}

// ─── Zod schema ───────────────────────────────────────────────────────────────

const generateSchema = z.object({
  meal_type: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  cuisine_type: z.string(),
  dietary_preference: z.enum(["vegetarian", "vegan", "non_vegetarian"]),
  calorie_target: z.number().min(100).max(2000),
  servings: z.number().min(1).max(10),
  exclude_ingredients: z.string().optional(),
});

type GenerateForm = z.infer<typeof generateSchema>;

// ─── Sub-components ───────────────────────────────────────────────────────────

function NutritionPill({
  label,
  value,
  unit,
  color,
}: {
  label: string;
  value: number;
  unit: string;
  color: string;
}) {
  return (
    <div className={cn("rounded-lg px-3 py-2 text-center", color)}>
      <p className="text-lg font-bold leading-none">{Math.round(value ?? 0)}</p>
      <p className="text-[10px] mt-0.5 opacity-80">
        {unit} {label}
      </p>
    </div>
  );
}

function RecipeCard({
  recipe,
  onSave,
}: {
  recipe: GeneratedRecipe;
  onSave?: (id: string) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(recipe.is_saved ?? false);
  const n = recipe.nutrition_per_serving ?? {};

  async function handleSave() {
    if (saved || !onSave) return;
    try {
      setSaving(true);
      await onSave(recipe.recipe_id);
      setSaved(true);
      toast.success("Recipe saved to your collection");
    } catch {
      toast.error("Failed to save recipe");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-gray-900">{recipe.title}</h2>
          <p className="text-sm text-gray-500 mt-1">{recipe.description}</p>
          <div className="flex items-center gap-3 mt-2">
            {recipe.cook_time_minutes && (
              <span className="flex items-center gap-1 text-xs text-gray-400">
                <Timer className="h-3.5 w-3.5" />
                {recipe.cook_time_minutes} min
              </span>
            )}
            {recipe.servings && (
              <span className="flex items-center gap-1 text-xs text-gray-400">
                <Users className="h-3.5 w-3.5" />
                {recipe.servings} servings
              </span>
            )}
            {recipe.cuisine && (
              <Badge variant="secondary" className="text-[10px]">
                {recipe.cuisine}
              </Badge>
            )}
          </div>
        </div>
        <Button
          variant={saved ? "secondary" : "outline"}
          size="sm"
          onClick={handleSave}
          disabled={saving || saved}
          className="shrink-0"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : saved ? (
            <>
              <BookmarkCheck className="h-4 w-4" />
              Saved
            </>
          ) : (
            <>
              <Bookmark className="h-4 w-4" />
              Save
            </>
          )}
        </Button>
      </div>

      {/* Nutrition per serving */}
      <div className="grid grid-cols-4 gap-2">
        <NutritionPill
          label="Calories"
          value={n.calories ?? 0}
          unit="kcal"
          color="bg-orange-50 text-orange-700"
        />
        <NutritionPill
          label="Protein"
          value={n.protein_g ?? 0}
          unit="g"
          color="bg-blue-50 text-blue-700"
        />
        <NutritionPill
          label="Carbs"
          value={n.carbs_g ?? 0}
          unit="g"
          color="bg-amber-50 text-amber-700"
        />
        <NutritionPill
          label="Fats"
          value={n.fats_g ?? 0}
          unit="g"
          color="bg-pink-50 text-pink-700"
        />
      </div>

      <Separator />

      {/* Ingredients */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          Ingredients
        </h3>
        <ul className="space-y-1.5">
          {(recipe.ingredients ?? []).map((ing, i) => (
            <li
              key={i}
              className="flex items-center justify-between text-sm rounded-md px-2 py-1.5 odd:bg-gray-50"
            >
              <span className="text-gray-800 capitalize">{ing.name}</span>
              <span className="text-gray-500 text-xs font-medium">
                {ing.quantity} {ing.unit}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <Separator />

      {/* Steps */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          Instructions
        </h3>
        <ol className="space-y-3">
          {(recipe.steps ?? []).map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-100 text-xs font-bold text-green-700">
                {i + 1}
              </span>
              <p className="text-sm text-gray-700 leading-relaxed pt-0.5">
                {step}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AiRecipesPage() {
  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);
  const [subLoading, setSubLoading] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [generatedRecipe, setGeneratedRecipe] = useState<GeneratedRecipe | null>(null);

  const [planLoading, setPlanLoading] = useState(false);
  const [mealPlan, setMealPlan] = useState<MealPlanDay[] | null>(null);

  const [history, setHistory] = useState<RecipeHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // ── Form ──────────────────────────────────────────────────────────────────

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<GenerateForm>({
    resolver: zodResolver(generateSchema),
    defaultValues: {
      meal_type: "lunch",
      cuisine_type: "Indian",
      dietary_preference: "non_vegetarian",
      calorie_target: 500,
      servings: 2,
      exclude_ingredients: "",
    },
  });

  // ── Fetch subscription ────────────────────────────────────────────────────

  useEffect(() => {
    api.get<SubscriptionStatus>("/subscriptions/status")
      .then((r) => setSubStatus(r.data))
      .catch(() => setSubStatus({ ai_recipes_remaining: 3, plan_name: "Free" }))
      .finally(() => setSubLoading(false));
  }, []);

  // ── Generate recipe ───────────────────────────────────────────────────────

  async function onGenerate(data: GenerateForm) {
    try {
      setGenerating(true);
      setGeneratedRecipe(null);
      const exclude = data.exclude_ingredients
        ? data.exclude_ingredients.split(",").map((s) => s.trim()).filter(Boolean)
        : [];
      const res = await api.post<GeneratedRecipe>("/ai/generate-recipe", {
        meal_type: data.meal_type,
        cuisine_type: data.cuisine_type,
        dietary_preference: data.dietary_preference,
        calorie_target: Number(data.calorie_target),
        servings: Number(data.servings),
        exclude_ingredients: exclude,
        available_ingredients: [],
      });
      setGeneratedRecipe(res.data);
      setSubStatus((prev) =>
        prev && prev.ai_recipes_remaining !== null
          ? { ...prev, ai_recipes_remaining: Math.max(0, prev.ai_recipes_remaining - 1) }
          : prev
      );
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      const msg = typeof detail === "string" ? detail : "Failed to generate recipe";
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  }

  // ── Save recipe ───────────────────────────────────────────────────────────

  async function handleSaveRecipe(id: string) {
    await api.patch(`/ai/recipes/${id}/save`);
  }

  // ── Generate meal plan ────────────────────────────────────────────────────

  async function handleGeneratePlan() {
    try {
      setPlanLoading(true);
      setMealPlan(null);
      const res = await api.post<{ days: MealPlanDay[] }>("/ai/suggest-meal-plan");
      setMealPlan(res.data.days ?? []);
    } catch {
      toast.error("Failed to generate meal plan");
    } finally {
      setPlanLoading(false);
    }
  }

  // ── Fetch history ─────────────────────────────────────────────────────────

  const fetchHistory = useCallback(async () => {
    try {
      setHistoryLoading(true);
      const res = await api.get<RecipeHistoryItem[]>("/ai/recipes/history");
      setHistory(res.data ?? []);
    } catch {
      toast.error("Failed to load recipe history");
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const limitReached = !subLoading && subStatus !== null && subStatus.ai_recipes_remaining === 0;

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">AI Recipes</h1>
          <p className="text-sm text-gray-500">Let AI craft personalised recipes for you</p>
        </div>
        {!subLoading && subStatus && (
          <div className="flex items-center gap-2">
            <Badge variant={limitReached ? "destructive" : "secondary"}>
              <Zap className="h-3 w-3 mr-1" />
              {subStatus.ai_recipes_remaining === null ? "Unlimited" : `${subStatus.ai_recipes_remaining} left`}
            </Badge>
            <Badge variant="outline">{subStatus.plan_name}</Badge>
          </div>
        )}
      </div>

      <Tabs defaultValue="generate">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="generate" className="flex-1 sm:flex-none">
            <Sparkles className="h-3.5 w-3.5 mr-1" />Generate
          </TabsTrigger>
          <TabsTrigger value="meal-plan" className="flex-1 sm:flex-none">
            <Calendar className="h-3.5 w-3.5 mr-1" />Meal Plan
          </TabsTrigger>
          <TabsTrigger value="history" className="flex-1 sm:flex-none" onClick={fetchHistory}>
            <Clock className="h-3.5 w-3.5 mr-1" />History
          </TabsTrigger>
        </TabsList>

        {/* ── Generate tab ───────────────────────────────────────────────── */}
        <TabsContent value="generate" className="mt-4 space-y-5">
          {limitReached ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-4 py-12 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-100">
                  <Zap className="h-7 w-7 text-amber-500" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">Recipe limit reached</h3>
                  <p className="text-sm text-gray-500 mt-1 max-w-xs">
                    You&apos;ve used all your AI recipe generations this month. Upgrade to unlock more.
                  </p>
                </div>
                <Button className="bg-amber-500 hover:bg-amber-600 text-white border-0">
                  Upgrade Plan
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold text-gray-700">Recipe Preferences</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit(onGenerate)} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      {/* Meal type */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-gray-600">Meal Type</label>
                        <Controller name="meal_type" control={control} render={({ field }) => (
                          <Select value={field.value} onValueChange={field.onChange}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="breakfast">Breakfast</SelectItem>
                              <SelectItem value="lunch">Lunch</SelectItem>
                              <SelectItem value="dinner">Dinner</SelectItem>
                              <SelectItem value="snack">Snack</SelectItem>
                            </SelectContent>
                          </Select>
                        )} />
                      </div>

                      {/* Cuisine */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-gray-600">Cuisine</label>
                        <Controller name="cuisine_type" control={control} render={({ field }) => (
                          <Select value={field.value} onValueChange={field.onChange}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Indian">Indian</SelectItem>
                              <SelectItem value="Mediterranean">Mediterranean</SelectItem>
                              <SelectItem value="Continental">Continental</SelectItem>
                              <SelectItem value="Asian">Asian</SelectItem>
                              <SelectItem value="Any">Any</SelectItem>
                            </SelectContent>
                          </Select>
                        )} />
                      </div>

                      {/* Dietary preference */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-gray-600">Dietary Preference</label>
                        <Controller name="dietary_preference" control={control} render={({ field }) => (
                          <Select value={field.value} onValueChange={field.onChange}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="non_vegetarian">Non-Vegetarian</SelectItem>
                              <SelectItem value="vegetarian">Vegetarian</SelectItem>
                              <SelectItem value="vegan">Vegan</SelectItem>
                            </SelectContent>
                          </Select>
                        )} />
                      </div>

                      {/* Calorie target */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-gray-600">Calorie Target (kcal)</label>
                        <input
                          type="number"
                          min={100} max={2000} step={50}
                          className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
                          {...register("calorie_target", { valueAsNumber: true })}
                        />
                        {errors.calorie_target && (
                          <p className="text-xs text-red-500">{errors.calorie_target.message}</p>
                        )}
                      </div>
                    </div>

                    {/* Servings */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-gray-600">Servings</label>
                      <input
                        type="number"
                        min={1} max={10}
                        className="w-32 rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
                        {...register("servings", { valueAsNumber: true })}
                      />
                    </div>

                    {/* Exclude ingredients */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-gray-600">
                        Exclude Ingredients <span className="text-gray-400">(comma separated, optional)</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. peanuts, dairy, mushrooms"
                        className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
                        {...register("exclude_ingredients")}
                      />
                    </div>

                    <Button type="submit" disabled={generating} className="w-full bg-green-500 hover:bg-green-600 text-white border-0">
                      {generating ? (
                        <><Loader2 className="h-4 w-4 animate-spin mr-2" />AI is crafting your recipe…</>
                      ) : (
                        <><Sparkles className="h-4 w-4 mr-2" />Generate Recipe</>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {generatedRecipe && (
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-2">
                      <ChefHat className="h-4 w-4 text-green-600" />
                      <CardTitle className="text-sm font-semibold text-gray-700">Your Recipe</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <RecipeCard recipe={generatedRecipe} onSave={handleSaveRecipe} />
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        {/* ── Meal Plan tab ───────────────────────────────────────────────── */}
        <TabsContent value="meal-plan" className="mt-4 space-y-5">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-gray-700">7-Day Meal Plan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-gray-500">
                Generate a personalised 7-day meal plan based on your profile and nutritional goals.
              </p>
              <Button onClick={handleGeneratePlan} disabled={planLoading || limitReached} className="w-full sm:w-auto bg-green-500 hover:bg-green-600 text-white border-0">
                {planLoading ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-2" />Generating plan…</>
                ) : (
                  <><Calendar className="h-4 w-4 mr-2" />Generate 7-Day Meal Plan</>
                )}
              </Button>

              {mealPlan && (
                <div className="space-y-3 mt-2">
                  {mealPlan.map((day) => (
                    <div key={day.day} className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Day {day.day}</p>
                      <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
                        {([["Breakfast", day.breakfast], ["Lunch", day.lunch], ["Dinner", day.dinner], ["Snack", day.snack]] as [string, string][]).map(([label, value]) => (
                          <div key={label}>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">{label}</p>
                            <p className="text-sm text-gray-800 mt-0.5 leading-snug">{value}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── History tab ─────────────────────────────────────────────────── */}
        <TabsContent value="history" className="mt-4 space-y-4">
          {historyLoading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-gray-400">
              <Loader2 className="h-4 w-4 animate-spin" />Loading history…
            </div>
          ) : history.length === 0 ? (
            <div className="py-12 text-center text-sm text-gray-400">
              No recipes generated yet. Generate your first recipe above.
            </div>
          ) : (
            history.map((item) => {
              const isExpanded = expandedId === item.id;
              // recipe_data from history already contains the full recipe
              const recipe: GeneratedRecipe | null = item.recipe_data
                ? { ...item.recipe_data, recipe_id: item.id, is_saved: item.is_saved }
                : null;

              return (
                <Card key={item.id}>
                  <CardContent className="p-0">
                    <button
                      type="button"
                      className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors rounded-xl"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {item.recipe_title || "Untitled Recipe"}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs text-gray-400">
                            {new Date(item.created_at).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}
                          </span>
                          {item.is_saved && (
                            <Badge className="text-[10px] bg-green-100 text-green-700 border-0">
                              <BookmarkCheck className="h-2.5 w-2.5 mr-0.5" />Saved
                            </Badge>
                          )}
                        </div>
                      </div>
                      {isExpanded
                        ? <ChevronUp className="h-4 w-4 text-gray-400 shrink-0" />
                        : <ChevronDown className="h-4 w-4 text-gray-400 shrink-0" />
                      }
                    </button>

                    {isExpanded && recipe && (
                      <>
                        <Separator />
                        <div className="px-4 py-4">
                          <RecipeCard recipe={recipe} onSave={handleSaveRecipe} />
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
