import type { Metadata } from "next";
import { NewsDetail } from "@/features/explore/news/news-pages";

export const metadata: Metadata = { title: "Article" };

export default async function Page({ params }: { params: Promise<{ articleId: string }> }) {
  const { articleId } = await params;
  return <NewsDetail articleId={articleId} />;
}
