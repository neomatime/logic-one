import type { Metadata } from "next";
import { CartPage } from "@/features/explore/shop/shop-pages";

export const metadata: Metadata = { title: "Cart" };

export default function Page() {
  return <CartPage />;
}
