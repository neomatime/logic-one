"use client";

import { BarChart3, FileText, Info, Layers, PlayCircle, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/display";
import { Label, Select } from "@/components/ui/form-controls";
import { LogicOneLogo } from "@/components/layout/brand";
import { useSessionStore } from "@/stores/session-store";
import type { RoleKey } from "@/types/domain";

const CAPABILITIES = [
  { icon: FileText, title: "Documents", text: "Store, organise and manage information." },
  { icon: PlayCircle, title: "Learning", text: "Training, product knowledge and assessments." },
  { icon: ShieldCheck, title: "Compliance", text: "Policies, declarations and obligations." },
  { icon: BarChart3, title: "Performance", text: "KPIs, reviews and professional development." },
  { icon: Layers, title: "Generate", text: "Create documents from approved templates.", future: true },
];

const DEMO_ROLES: { key: RoleKey; label: string }[] = [
  { key: "system-admin", label: "System Administrator (all demo controls)" },
  { key: "employee", label: "Employee" },
  { key: "manager", label: "Manager" },
  { key: "hr", label: "HR" },
  { key: "compliance-officer", label: "Compliance Officer" },
  { key: "content-admin", label: "Content Administrator" },
];

function MicrosoftMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
      <rect x="0" y="0" width="10" height="10" fill="#F25022" />
      <rect x="12" y="0" width="10" height="10" fill="#7FBA00" />
      <rect x="0" y="12" width="10" height="10" fill="#00A4EF" />
      <rect x="12" y="12" width="10" height="10" fill="#FFB900" />
    </svg>
  );
}

export function SignInLanding() {
  const router = useRouter();
  const signIn = useSessionStore((s) => s.signIn);
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<RoleKey>("system-admin");
  const [pending, setPending] = useState(false);

  const continueDemo = () => {
    setPending(true);
    signIn(role);
    router.push("/overview");
  };

  return (
    <main id="main-content" className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-white">
      <Image
        src="/images/brand/logic-one-hero-background.png"
        alt=""
        fill
        priority
        sizes="100vw"
        className="l1-hero-image -z-10 object-cover object-[72%_center] opacity-40 md:object-right md:opacity-100"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-white via-white/80 to-transparent lg:via-white/40" />

      <header className="flex items-center gap-6 px-6 pt-10 md:px-[7.5vw] md:pt-12">
        <LogicOneLogo className="h-8 md:h-9" />
        <span aria-hidden className="hidden h-8 w-px bg-line sm:block" />
        <span className="tracking-label hidden text-xs font-medium text-navy sm:block">KNOWLEDGE &amp; COMPLIANCE</span>
      </header>

      <section className="flex flex-1 flex-col justify-center px-6 py-14 md:px-[7.5vw]">
        <span aria-hidden className="mb-9 block h-[5px] w-[86px] bg-teal" />
        <h1 className="max-w-[820px] text-[38px] leading-[1.12] font-light tracking-[-0.02em] text-navy md:text-[54px]">
          HIMARK&apos;s knowledge, learning and compliance platform.
        </h1>
        <p className="mt-6 max-w-[620px] text-[17px] leading-relaxed text-slate md:text-xl">
          A secure, centralised platform to manage company documents, deliver learning, ensure compliance and grow our people.
        </p>
        <div className="mt-10">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-[68px] w-full max-w-[440px] items-center justify-center gap-4 border border-line bg-white text-lg text-navy shadow-float transition-[border-color,box-shadow] duration-150 hover:border-steel hover:shadow-pop"
          >
            <MicrosoftMark />
            Sign in with Microsoft
          </button>
          <p className="mt-3 flex items-center gap-2 text-xs text-slate">
            <Info className="size-3.5" aria-hidden /> Prototype: Microsoft sign-in is not connected yet. A local demo session is used instead.
          </p>
        </div>

        <ul className="mt-16 grid max-w-[980px] grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-line">
          {CAPABILITIES.map(({ icon: Icon, title, text, future }, i) => (
            <li key={title} className={i > 0 ? "lg:pl-6" : undefined}>
              <div className="flex items-center gap-3">
                <span className="inline-flex size-14 items-center justify-center bg-mist">
                  <Icon className="size-7 text-navy" strokeWidth={1.4} />
                </span>
                {future ? (
                  <Badge tone="teal" className="font-normal">
                    Future
                  </Badge>
                ) : null}
              </div>
              <p className="mt-4 text-[17px] font-medium text-navy">{title}</p>
              <p className="mt-1 text-sm leading-snug text-slate">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <footer className="flex flex-wrap items-center gap-x-6 gap-y-2 px-6 pb-10 md:px-[7.5vw]">
        <LogicOneLogo className="h-5" />
        <span aria-hidden className="hidden h-6 w-px bg-line sm:block" />
        <span className="tracking-label text-[11px] font-medium text-slate">KNOWLEDGE. LEARNING. COMPLIANCE. PERFORMANCE.</span>
      </footer>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm">
          <DialogHeader title="Demo sign-in" description="Microsoft Entra ID authentication will be connected in the backend phase." />
          <DialogBody className="space-y-4">
            <p className="text-sm leading-relaxed text-slate">
              This prototype does not contact Microsoft and never asks for your password. Continue with the fictional demo employee
              <strong className="font-medium text-navy"> John Mathebula</strong>. All data stays in this browser.
            </p>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="demo-role">Demonstrate the interface as</Label>
              <Select id="demo-role" value={role} onChange={(e) => setRole(e.target.value as RoleKey)}>
                {DEMO_ROLES.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label}
                  </option>
                ))}
              </Select>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={continueDemo} pending={pending} pendingLabel="Opening LOGIC ONE">
              Continue to demo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
