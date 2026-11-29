import Link from "next/link";
import { LogicOneLogo } from "@/components/layout/brand";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center">
      <LogicOneLogo className="h-7" />
      <span aria-hidden className="h-[5px] w-16 bg-teal" />
      <h1 className="text-3xl font-light text-navy">Page not found</h1>
      <p className="max-w-sm text-slate">The page you are looking for does not exist or has moved.</p>
      <Link href="/overview" className="bg-navy px-5 py-2.5 text-sm font-medium text-white hover:bg-ink">
        Back to Overview
      </Link>
    </main>
  );
}
