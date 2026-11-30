"use client";

import { ArrowRight, MapPin } from "lucide-react";
import Link from "next/link";
import { OrgMark } from "@/components/explore/explore-layout";
import { Container, Eyebrow, ExploreImage, Portrait, Reveal } from "@/components/explore/explore-ui";
import { Button } from "@/components/ui/button";
import { Badge, Skeleton } from "@/components/ui/display";
import { formatDate } from "@/lib/dates";
import { sectionLabel, sectionVisible } from "@/lib/organisation-config";
import { HeroBackground } from "@/components/layout/hero-background";
import { OrganisationHub } from "./organisation-hub";
import { useExploreAccess, useExploreConfig, useExploreCulture, useExploreNews, useExplorePeople, useExploreVacancies } from "../hooks";

function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2 text-sm font-medium text-teal-strong hover:text-navy">
      {children} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

export function ExploreOverview() {
  const config = useExploreConfig();
  const { signedIn } = useExploreAccess();
  const people = useExplorePeople();
  const news = useExploreNews();
  const culture = useExploreCulture();
  const vacancies = useExploreVacancies();
  const c = config.data;

  if (!c) {
    return (
      <Container className="space-y-6 py-16" role="status" aria-label="Loading">
        <Skeleton className="h-[420px]" />
        <Skeleton className="h-40" />
      </Container>
    );
  }

  const show = (s: Parameters<typeof sectionVisible>[1]) => sectionVisible(c, s, signedIn);
  const featuredPeople = (people.data ?? []).filter((p) => p.status === "published").sort((a, b) => Number(b.isLeader) - Number(a.isLeader) || a.order - b.order).slice(0, 4);
  const latestNews = (news.data ?? []).filter((n) => n.status === "published").sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "")).slice(0, 3);
  const highlights = (culture.data ?? []).filter((x) => x.status === "published").sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const roles = (vacancies.data ?? []).filter((v) => v.status === "published").slice(0, 3);

  return (
    <>
      <section aria-label="Introduction" className="relative isolate overflow-hidden border-b border-line">
        <HeroBackground className="-z-10" defaultPosition="object-right" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-white via-white/85 to-white/10" />
        <Container className="py-12 md:py-16">
          <Eyebrow>{c.tagline}</Eyebrow>
          <h1 className="max-w-3xl text-[36px] leading-[1.08] font-light tracking-[-0.02em] text-navy md:text-[48px]">Inside {c.shortName}</h1>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-slate">Your organisation, people and tools — all in one place.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {show("story") ? <Button asChild><Link href="/explore/story">Our Story</Link></Button> : null}
            {show("careers") ? <Button asChild variant="secondary"><Link href="/explore/careers">Explore careers</Link></Button> : null}
          </div>
        </Container>
      </section>

      <OrganisationHub config={c} showNews={show("news")} />

      <Container className="grid gap-12 py-20 md:grid-cols-2">
        <Reveal>
          <Eyebrow>Mission</Eyebrow>
          <p className="text-2xl leading-snug font-light text-navy">{c.mission}</p>
        </Reveal>
        <Reveal delay={0.05}>
          <Eyebrow>Vision</Eyebrow>
          <p className="text-2xl leading-snug font-light text-navy">{c.vision}</p>
        </Reveal>
      </Container>

      <section aria-label="Values" className="border-y border-line bg-offwhite">
        <Container className="py-16">
          <Eyebrow>Our values</Eyebrow>
          <ul className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
            {c.values.map((v, i) => (
              <Reveal as="li" key={v.title} delay={i * 0.04} className="bg-offwhite p-6">
                  <p className="text-lg text-navy">{v.title}</p>
                  <p className="mt-2 text-sm leading-relaxed text-slate">{v.description}</p>
                </Reveal>
            ))}
          </ul>
        </Container>
      </section>

      {show("story") ? (
        <Container className="grid gap-10 py-20 md:grid-cols-[1fr_1.3fr] md:items-center">
          <Reveal>
            <Eyebrow>Our history</Eyebrow>
            <h2 className="text-3xl font-light text-navy">From a four-person practice to {c.divisions.length} divisions</h2>
          </Reveal>
          <Reveal delay={0.05}>
            <p className="text-[17px] leading-relaxed text-graphite">{c.history}</p>
            <div className="mt-6"><MoreLink href="/explore/story">Read our story</MoreLink></div>
          </Reveal>
        </Container>
      ) : null}

      {show("people") && featuredPeople.length ? (
        <section aria-label="Featured people" className="border-t border-line">
          <Container className="py-20">
            <div className="mb-10 flex items-end justify-between gap-4">
              <div><Eyebrow>Our people</Eyebrow><h2 className="text-3xl font-light text-navy">The people behind the work</h2></div>
              <MoreLink href="/explore/people">Meet the team</MoreLink>
            </div>
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {featuredPeople.map((p, i) => (
                <Reveal as="li" key={p.id} delay={i * 0.04}>
                    <Link href={`/explore/people/${p.id}`} className="group block">
                      <Portrait name={p.name} image={p.photo} className="transition-opacity group-hover:opacity-90" />
                      <p className="mt-3 text-[15px] text-navy group-hover:text-teal-strong">{p.name}</p>
                      <p className="text-sm text-slate">{p.title}</p>
                    </Link>
                  </Reveal>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}

      {show("news") && latestNews.length ? (
        <section aria-label="Latest news" className="border-t border-line bg-offwhite">
          <Container className="py-20">
            <div className="mb-10 flex items-end justify-between gap-4">
              <div><Eyebrow>News & updates</Eyebrow><h2 className="text-3xl font-light text-navy">Latest from {c.shortName}</h2></div>
              <MoreLink href="/explore/news">All news</MoreLink>
            </div>
            <ul className="grid gap-6 md:grid-cols-3">
              {latestNews.map((n, i) => (
                <Reveal as="li" key={n.id} delay={i * 0.04}>
                    <Link href={`/explore/news/${n.id}`} className="group block border border-line bg-white transition-colors hover:border-steel">
                      <ExploreImage image={n.image} className="aspect-[16/9] w-full" />
                      <div className="p-5">
                        <p className="text-xs text-slate">{n.category} · {formatDate(n.publishedAt)}</p>
                        <p className="mt-2 text-lg leading-snug text-navy group-hover:text-teal-strong">{n.title}</p>
                      </div>
                    </Link>
                  </Reveal>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}

      {show("life") && highlights.length ? (
        <Container className="py-20">
          <div className="mb-10 flex items-end justify-between gap-4">
            <div><Eyebrow>Culture</Eyebrow><h2 className="text-3xl font-light text-navy">{sectionLabel(c, "life")}</h2></div>
            <MoreLink href="/explore/life">See more</MoreLink>
          </div>
          <ul className="grid gap-6 md:grid-cols-3">
            {highlights.map((h, i) => (
              <Reveal as="li" key={h.id} delay={i * 0.04}>
                  <Link href={`/explore/life#${h.id}`} className="group block">
                    <ExploreImage image={h.image} className="aspect-[4/3] w-full" />
                    <p className="mt-3 text-lg leading-snug text-navy group-hover:text-teal-strong">{h.title}</p>
                    <p className="mt-1 text-sm text-slate">{h.summary}</p>
                  </Link>
                </Reveal>
            ))}
          </ul>
        </Container>
      ) : null}

      {show("careers") && roles.length ? (
        <section aria-label="Featured careers" className="border-t border-line">
          <Container className="py-20">
            <div className="mb-8 flex items-end justify-between gap-4">
              <div><Eyebrow>Careers</Eyebrow><h2 className="text-3xl font-light text-navy">Open roles</h2></div>
              <MoreLink href="/explore/careers">All vacancies</MoreLink>
            </div>
            <ul className="divide-y divide-line border-y border-line">
              {roles.map((v) => (
                <li key={v.id}>
                  <Link href={`/explore/careers/${v.id}`} className="group flex flex-wrap items-center gap-4 py-5">
                    <span className="min-w-60 flex-1 text-lg text-navy group-hover:text-teal-strong">{v.title}</span>
                    <span className="flex items-center gap-1.5 text-sm text-slate"><MapPin className="size-4" aria-hidden />{v.location}</span>
                    <Badge>{v.employmentType}</Badge>
                    <ArrowRight className="size-5 text-teal" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}

      <section aria-label="Get involved" className="bg-navy text-white">
        <Container className="flex flex-col gap-6 py-16 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-6">
            <OrgMark config={c} inverse className="hidden h-16 shrink-0 sm:inline-block" />
            <div>
            <h2 className="text-3xl font-light">{signedIn ? `Welcome back to ${c.shortName}` : `Build what's next with ${c.shortName}`}</h2>
            <p className="mt-2 text-white/75">{signedIn ? "Your workspace has your planner, learning and KPIs." : "Discover open roles or get in touch with our team."}</p>
            </div>
          </div>
          <div className="flex gap-3">
            {signedIn ? (
              <Button asChild className="bg-white text-navy hover:bg-white/90"><Link href="/overview">Go to Workspace</Link></Button>
            ) : (
              <>
                {show("careers") ? <Button asChild className="bg-white text-navy hover:bg-white/90"><Link href="/explore/careers">View careers</Link></Button> : null}
                <Button asChild variant="secondary" className="border-white/40 bg-transparent text-white hover:bg-white/10"><a href={`mailto:${c.contact.email}`}>Contact us</a></Button>
              </>
            )}
          </div>
        </Container>
      </section>
    </>
  );
}
