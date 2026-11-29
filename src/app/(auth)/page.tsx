import type { Metadata } from "next";
import { SignInLanding } from "@/features/auth/sign-in-landing";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return <SignInLanding />;
}
