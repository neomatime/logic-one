import type { Metadata } from "next";
import { ProductDetail } from "@/features/explore/shop/shop-pages";

export const metadata: Metadata = { title: "Product" };

export default async function Page({ params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  return <ProductDetail productId={productId} />;
}
