import type { Metadata } from "next";
import { PeopleDirectory } from "@/features/explore/people/people-pages";

export const metadata: Metadata = { title: "Our People" };

export default function Page() {
  return <PeopleDirectory />;
}
