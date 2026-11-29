import { Layers } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/page-hero";
import { Badge } from "@/components/ui/display";

export const metadata: Metadata = { title: "Generate" };

export default function GeneratePage() {
  return (
    <div className="space-y-5">
      <PageHero title="Generate" description="Create documents from approved templates." eyebrow={<Badge tone="teal" className="mb-4">Coming Later</Badge>} />
      <section className="grid gap-6 border border-line bg-white p-6 md:grid-cols-[auto_1fr] md:p-8">
        <Layers className="size-10 text-teal" strokeWidth={1.3} aria-hidden />
        <div className="max-w-2xl space-y-4 text-[15px] leading-relaxed text-slate">
          <h2 className="text-xl font-normal text-navy">Document generation is planned for a future release</h2>
          <p>
            Generate will let teams produce proposals, reports and client deliverables from templates approved in the document library, with
            governance over which templates and data sources can be used.
          </p>
          <p>It is intentionally not implemented in this prototype. Nothing on this page creates or sends documents.</p>
          <p>
            Until then, approved templates are available in{" "}
            <Link href="/documents/f-templates" className="font-medium text-teal-strong hover:text-navy">
              Documents &gt; Templates
            </Link>
            .
          </p>
        </div>
      </section>
    </div>
  );
}
