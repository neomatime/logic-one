import type { Metadata } from "next";
import { ShopPage } from "@/features/explore/shop/shop-pages";

export const metadata: Metadata = { title: "Shop" };

export default function Page() {
  return <ShopPage />;
}
