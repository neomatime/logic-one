import type { Metadata } from "next";
import { LifePage } from "@/features/explore/culture/life-page";

export const metadata: Metadata = { title: "Life at the Organisation" };

export default function Page() {
  return <LifePage />;
}
