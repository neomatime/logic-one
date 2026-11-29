import type { Metadata } from "next";
import { NewsPage } from "@/features/explore/news/news-pages";

export const metadata: Metadata = { title: "News & Updates" };

export default function Page() {
  return <NewsPage />;
}
