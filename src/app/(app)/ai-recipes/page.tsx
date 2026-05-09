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

// ─── Types ────────────────────────────────────────────────────────────────────

interface Ingredient {
  name: string;
  quantity: string;
  unit: string;
}

interface RecipeNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

interface GeneratedRecipe {
  id: string;
  name: string;
  description: string;
  ingredients: Ingredient[];
  instructions: string[];
  nutrition: RecipeNutrition;
  cuisine_preference?: string;
  dietary_restrictions?: string[];
  saved?: boolean;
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
  name: string;
  created_at: string;
  saved: boolean;
  cuisine_preference?: string;
  recipe?: GeneratedRecipe;
}

interface SubscriptionStatus {
  ai_recipes_remaining: number;
  ai_recipes_limit: number;
  plan_name: string;
}

type CuisinePreference =
  | "Indian"
  | "Mediterranean"
  | "Continental"
  | "Asian";

const DIETARY_OPTIONS = [
  { value: "vegetarian", label: "Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "gluten-free", label: "Gluten-Free" },
] as const;

// ─── Zod schema ───────────────────────────────────────────────────────────────

const generateSchema = z.object({
  cuisine_preference: z.enum([
    "Indian",
    "Mediterranean",
    "Continental",
    "Asian",
  ]),
  dietary_restrictions: z.array(z.string()).optional(),
  additional_notes: z.string().max(500).optional(),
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
      <p className="text-lg font-bold leading-none">{Math.round(value)}</p>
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
  const [saved, setSaved] = useState(recipe.saved ?? false);

  async function handleSave() {
    if (saved || !onSave) return;
    try {
      setSaving(true);
      await onSave(recipe.id);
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
          <h2 className="text-lg font-bold text-gray-900">{recipe.name}</h2>
          <p className="text-sm text-gray-500 mt-1">{recipe.description}</p>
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

      {/* Nutrition */}
      <div className="grid grid-cols-4 gap-2">
        <NutritionPill
          label="Calories"
          value={recipe.nutrition.calories}
          unit="kcal"
          color="bg-orange-50 text-orange-700"
        />
        <NutritionPill
          label="Protein"
          value={recipe.nutrition.protein}
          unit="g"
          color="bg-blue-50 text-blue-700"
        />
        <NutritionPill
          label="Carbs"
          value={recipe.nutrition.carbs}
          unit="g"
          color="bg-amber-50 text-amber-700"
        />
        <NutritionPill
          label="Fats"
          value={recipe.nutrition.fats}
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
          {recipe.ingredients.map((ing, i) => (
            <li
              key={i}
              className="flex items-center justify-between text-sm rounded-md px-2 py-1.5 odd:bg-gray-50"
            >
              <span className="text-gray-800">{ing.name}</span>
              <span className="text-gray-500 text-xs font-medium">
                {ing.quantity} {ing.unit}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <Separator />

      {/* Instructions */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">
          Instructions
        </h3>
        <ol className="space-y-3">
          {recipe.instructions.map((step, i) => (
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
  // Subscription
  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);
  const [subLoading, setSubLoading] = useState(true);

  // Generate tab
  const [generating, setGenerating] = useState(false);
  const [generatedRecipe, setGeneratedRecipe] =
    useState<GeneratedRecipe | null>(null);

  // Meal plan tab
  const [planLoading, setPlanLoading] = useState(false);
  const [mealPlan, setMealPlan] = useState<MealPlanDay[] | null>(null);

  // History tab
  const [history, setHistory] = useState<RecipeHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // ── Form ────────────────────────────────────────────────────────────────────

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<GenerateForm>({
    resolver: zodResolver(generateSchema),
    defaultValues: {
      cuisine_preference: "Indian",
      dietary_restrictions: [],
      additional_notes: "",
    },
  });

  const watchCuisine = watch("cuisine_preference");
  const watchDietary = watch("dietary_restrictions") ?? [];

  // ── Fetch subscription ──────────────────────────────────────────────────────

  useEffect(() => {
    async function fetchSub() {
      try {
        const res = await api.get<SubscriptionStatus>("/subscriptions/status");
        setSubStatus(res.data);
      } catch {
        setSubStatus({
          ai_recipes_remaining: 0,
          ai_recipes_limit: 0,
          plan_name: "Free",
        });
      } finally {
        setSubLoading(false);
      }
    }
    fetchSub();
  }, []);

  // ── Generate recipe ─────────────────────────────────────────────────────────

  async function onGenerate(data: GenerateForm) {
    try {
      setGenerating(true);
      setGeneratedRecipe(null);
      const res = await api.post<GeneratedRecipe>("/ai/generate-recipe", {
        cuisine_preference: data.cuisine_preference,
        dietary_restrictions: data.dietary_restrictions ?? [],
        additional_notes: data.additional_notes ?? "",
      });
      setGeneratedRecipe(res.data);
      // Update remaining count
      setSubStatus((prev) =>
        prev
          ? {
              ...prev,
              ai_recipes_remaining: Math.max(
                0,
                prev.ai_recipes_remaining - 1
              ),
            }
          : prev
      );
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail ?? "Failed to generate recipe";
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  }

  // ── Save recipe ─────────────────────────────────────────────────────────────

  async function handleSaveRecipe(id: string) {
    await api.patch(`/ai/recipes/${id}/save`);
  }

  // ── Generate meal plan ──────────────────────────────────────────────────────

  async function handleGeneratePlan() {
    try {
      setPlanLoading(true);
      setMealPlan(null);
      const res = await api.post<{ days: MealPlanDay[] }>(
        "/ai/suggest-meal-plan"
      );
      setMealPlan(res.data.days ?? []);
    } catch {
      toast.error("Failed to generate meal plan");
    } finally {
      setPlanLoading(false);
    }
  }

  // ── Fetch history ───────────────────────────────────────────────────────────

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

  // ── Expand history item ─────────────────────────────────────────────────────

  async function handleExpand(item: RecipeHistoryItem) {
    if (expandedId === item.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(item.id);
    if (!item.recipe) {
      try {
        const res = await api.get<GeneratedRecipe>(`/ai/recipes/${item.id}`);
        setHistory((prev) =>
          prev.map((h) =>
            h.id === item.id ? { ...h, recipe: res.data } : h
          )
        );
      } catch {
        toast.error("Failed to load recipe details");
      }
    }
  }

  // ── Limit reached check ─────────────────────────────────────────────────────

  const limitReached =
    !subLoading &&
    subStatus !== null &&
    subStatus.ai_recipes_remaining === 0;

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Page header + subscription badge */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">AI Recipes</h1>
          <p className="text-sm text-gray-500">
            Let AI craft personalised recipes for you
          </p>
        </div>

        {subLoading ? null : subStatus ? (
          <div className="flex items-center gap-2">
            <Badge variant={limitReached ? "destructive" : "secondary"}>
              <Zap className="h-3 w-3" />
              {subStatus.ai_recipes_remaining} /{" "}
              {subStatus.ai_recipes_limit} recipes left
            </Badge>
            <Badge variant="outline">{subStatus.plan_name}</Badge>
          </div>
        ) : null}
      </div>

      <Tabs defaultValue="generate">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="generate" className="flex-1 sm:flex-none">
            <Sparkles className="h-3.5 w-3.5" />
            Generate
          </TabsTrigger>
          <TabsTrigger value="meal-plan" className="flex-1 sm:flex-none">
            <Calendar className="h-3.5 w-3.5" />
            Meal Plan
          </TabsTrigger>
          <TabsTrigger
            value="history"
            className="flex-1 sm:flex-none"
            onClick={fetchHistory}
          >
            <Clock className="h-3.5 w-3.5" />
            History
          </TabsTrigger>
        </TabsList>

        {/* ── Generate tab ─────────────────────────────────────────────────── */}
        <TabsContent value="generate" className="mt-4 space-y-5">
          {limitReached ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-4 py-12 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-100">
                  <Zap className="h-7 w-7 text-amber-500" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">
                    Recipe limit reached
                  </h3>
                  <p className="text-sm text-gray-500 mt-1 max-w-xs">
                    You&apos;ve used all your AI recipe generations for this
                    period. Upgrade your plan to unlock more.
                  </p>
                </div>
                <Button className="bg-amber-500 hover:bg-amber-600 text-white border-0">
                  Upgrade Plan
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Form card */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold text-gray-700">
                    Recipe Preferences
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={handleSubmit(onGenerate)}
                    className="space-y-5"
                  >
                    {/* Cuisine */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-gray-600">
                        Cuisine Preference
                      </label>
                      <Controller
                        name="cuisine_preference"
                        control={control}
                        render={({ field }) => (
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select cuisine" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Indian">Indian</SelectItem>
                              <SelectItem value="Mediterranean">
                                Mediterranean
                              </SelectItem>
                              <SelectItem value="Continental">
                                Continental
                              </SelectItem>
                              <SelectItem value="Asian">Asian</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      />
                      {errors.cuisine_preference && (
                        <p className="text-xs text-red-500">
                          {errors.cuisine_preference.message}
                        </p>
                      )}
                    </div>

                    {/* Dietary restrictions */}
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-gray-600">
                        Dietary Restrictions
                      </label>
                      <div className="flex flex-wrap gap-3">
                        {DIETARY_OPTIONS.map((opt) => {
                          const checked = watchDietary.includes(opt.value);
                          return (
                            <label
                              key={opt.value}
                              className={cn(
                                "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                                checked
                                  ? "border-green-500 bg-green-50 text-green-700"
                                  : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                              )}
                            >
                              <input
                                type="checkbox"
                                value={opt.value}
                                className="sr-only"
                                {...register("dietary_restrictions")}
                              />
                              {opt.label}
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Additional notes */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-gray-600">
                        Additional Notes{" "}
                        <span className="text-gray-400">(optional)</span>
                      </label>
                      <textarea
                        className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 resize-none"
                        rows={3}
                        placeholder="E.g. low sodium, no nuts, quick to prepare…"
                        {...register("additional_notes")}
                      />
                      {errors.additional_notes && (
                        <p className="text-xs text-red-500">
                          {errors.additional_notes.message}
                        </p>
                      )}
                    </div>

                    <Button
                      type="submit"
                      disabled={generating}
                      className="w-full"
                    >
                      {generating ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          AI is crafting your recipe…
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          Generate Recipe
                        </>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Generated recipe result */}
              {generatedRecipe && (
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-2">
                      <ChefHat className="h-4 w-4 text-green-600" />
                      <CardTitle className="text-sm font-semibold text-gray-700">
                        Your Recipe
                      </CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <RecipeCard
                      recipe={generatedRecipe}
                      onSave={handleSaveRecipe}
                    />
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        {/* ── Meal Plan tab ─────────────────────────────────────────────────── */}
        <TabsContent value="meal-plan" className="mt-4 space-y-5">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-gray-700">
                7-Day Meal Plan
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-gray-500">
                Generate a personalised 7-day meal plan based on your profile
                and nutritional goals.
              </p>
              <Button
                onClick={handleGeneratePlan}
                disabled={planLoading || limitReached}
                className="w-full sm:w-auto"
              >
                {planLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating plan…
                  </>
                ) : (
                  <>
                    <Calendar className="h-4 w-4" />
                    Generate 7-Day Meal Plan
                  </>
                )}
              </Button>

              {mealPlan && (
                <div className="space-y-3 mt-2">
                  {mealPlan.map((day) => (
                    <div
                      key={day.day}
                      className="rounded-xl border border-gray-100 bg-gray-50 p-4"
                    >
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">
                        Day {day.day}
                      </p>
                      <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
                        {(
                          [
                            ["Breakfast", day.breakfast],
                            ["Lunch", day.lunch],
                            ["Dinner", day.dinner],
                            ["Snack", day.snack],
                          ] as [string, string][]
                        ).map(([label, value]) => (
                          <div key={label}>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                              {label}
                            </p>
                            <p className="text-sm text-gray-800 mt-0.5 leading-snug">
                              {value}
                            </p>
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

        {/* ── History tab ───────────────────────────────────────────────────── */}
        <TabsContent value="history" className="mt-4 space-y-4">
          {historyLoading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-gray-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading history…
            </div>
          ) : history.length === 0 ? (
            <div className="py-12 text-center text-sm text-gray-400">
              No recipes generated yet. Generate your first recipe above.
            </div>
          ) : (
            history.map((item) => {
              const isExpanded = expandedId === item.id;
              return (
                <Card key={item.id}>
                  <CardContent className="p-0">
                    <button
                      type="button"
                      className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors rounded-xl"
                      onClick={() => handleExpand(item)}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {item.name}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs text-gray-400">
                            {new Date(item.created_at).toLocaleDateString(
                              "en-US",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              }
                            )}
                          </span>
                          {item.cuisine_preference && (
                            <Badge variant="secondary" className="text-[10px]">
                              {item.cuisine_preference}
                            </Badge>
                          )}
                          {item.saved && (
                            <Badge className="text-[10px] bg-green-100 text-green-700">
                              <BookmarkCheck className="h-2.5 w-2.5" />
                              Saved
                            </Badge>
                          )}
                        </div>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-gray-400 shrink-0" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-gray-400 shrink-0" />
                      )}
                    </button>

                    {isExpanded && (
                      <>
                        <Separator />
                        <div className="px-4 py-4">
                          {item.recipe ? (
                            <RecipeCard
                              recipe={item.recipe}
                              onSave={handleSaveRecipe}
                            />
                          ) : (
                            <div className="flex items-center justify-center gap-2 py-4 text-sm text-gray-400">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Loading recipe…
                            </div>
                          )}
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
