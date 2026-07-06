import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { NavigationProgress } from "@/components/layout/NavigationProgress";

const inter = Inter({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "NutriPlan AI — Your Smart Diet Companion",
  description: "AI-powered recipe generation, calorie tracking, and personalized diet plans.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.className} antialiased`} suppressHydrationWarning>
        <NavigationProgress />
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
