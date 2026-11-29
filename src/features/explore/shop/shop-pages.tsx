"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, Info, Lock, Minus, Package, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { SearchField } from "@/components/common/search-field";
import { EmptyState, NoResults } from "@/components/common/states";
import { AdminControls, Container, EmployeeGate, Eyebrow, ExploreImage, ImagePicker, PageIntro } from "@/components/explore/explore-ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge, Skeleton } from "@/components/ui/display";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { formatMoney, sectionLabel, sectionVisible } from "@/lib/organisation-config";
import { repositories } from "@/lib/repositories";
import { cn, createId } from "@/lib/utils";
import { useCartStore } from "@/stores/cart-store";
import type { OrganisationConfig, Product, ProductCategory, ShopOrder } from "@/types/explore";
import { useExploreAccess, useExploreConfig, useExploreProducts, useMyOrders } from "../hooks";

const CATEGORIES: ProductCategory[] = ["Apparel", "Accessories", "Work Essentials", "Limited Editions"];

/** The price this viewer pays: employee pricing applies only when configured and signed in. */
function unitPrice(p: Product, c: OrganisationConfig, signedIn: boolean) {
  return c.shop.employeePricing && signedIn && p.employeePrice ? p.employeePrice : p.price;
}
const inStock = (p: Product) => p.variants.reduce((n, v) => n + v.stock, 0);

function Price({ p, c, signedIn, large }: { p: Product; c: OrganisationConfig; signedIn: boolean; large?: boolean }) {
  const price = unitPrice(p, c, signedIn);
  const discounted = price < p.price;
  return (
    <span className={cn("flex flex-wrap items-baseline gap-2", large && "text-2xl")}>
      <span className="text-navy">{formatMoney(price, c.currency)}</span>
      {discounted ? <span className={cn("text-slate line-through", large ? "text-base" : "text-xs")}>{formatMoney(p.price, c.currency)}</span> : null}
      {discounted ? <span className={cn("text-teal-strong", large ? "text-sm" : "text-xs")}>Employee price</span> : null}
    </span>
  );
}

/* ----------------------------------------------------------------- Admin */

const productSchema = z
  .object({
    name: z.string().trim().min(2, "Enter the product name"),
    category: z.enum(["Apparel", "Accessories", "Work Essentials", "Limited Editions"]),
    description: z.string().trim().min(10, "Describe the product"),
    price: z.coerce.number<string | number>().positive("Enter a price above zero"),
    employeePrice: z.union([z.literal(""), z.coerce.number<string | number>().positive("Enter a price above zero")]),
    employeeOnly: z.boolean(),
    status: z.enum(["draft", "published", "archived"]),
    variants: z.array(z.object({ id: z.string(), label: z.string().trim().min(1, "Label required"), stock: z.coerce.number<string | number>().int("Whole number").min(0, "0 or more") })).min(1, "Add at least one variant"),
    image: z.object({ kind: z.enum(["demo", "upload", "brand"]), seed: z.number().optional(), blobId: z.string().nullable().optional(), alt: z.string() }),
  })
  .refine((v) => v.employeePrice === "" || Number(v.employeePrice) <= Number(v.price), { path: ["employeePrice"], message: "Employee price cannot exceed the standard price" });
type ProductInput = z.input<typeof productSchema>;
type ProductForm = z.output<typeof productSchema>;

function ProductDialog({ product, onOpenChange }: { product?: Product; onOpenChange: (o: boolean) => void }) {
  const form = useForm<ProductInput, unknown, ProductForm>({
    resolver: zodResolver(productSchema),
    defaultValues: product
      ? { name: product.name, category: product.category, description: product.description, price: product.price, employeePrice: product.employeePrice ?? "", employeeOnly: product.employeeOnly, status: product.status, variants: product.variants, image: product.images[0] ?? { kind: "demo", seed: 601, alt: product.name } }
      : { name: "", category: "Apparel", description: "", price: "", employeePrice: "", employeeOnly: false, status: "draft", variants: [{ id: createId("var"), label: "One size", stock: 10 }], image: { kind: "demo", seed: 601, alt: "Product image" } },
  });
  const variants = useFieldArray({ control: form.control, name: "variants" });
  const save = useAppMutation({
    mutationFn: (v: ProductForm) =>
      repositories.explore.saveProduct({
        id: product?.id,
        name: v.name,
        category: v.category,
        description: v.description,
        price: v.price,
        employeePrice: v.employeePrice === "" ? null : v.employeePrice,
        employeeOnly: v.employeeOnly,
        status: v.status,
        variants: v.variants,
        images: [{ ...v.image, alt: v.image.alt || v.name }, ...(product?.images.slice(1) ?? [])],
      }),
    invalidate: ["explore"],
    success: product ? "Product saved" : "Product created",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="xl" className="h-[min(94dvh,860px)]">
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader title={product ? "Edit product" : "New product"} />
          <DialogBody className="grid gap-5 md:grid-cols-[1fr_280px]">
            <div className="space-y-4">
              <FormField label="Name" htmlFor="pr-name" error={e.name?.message}><Input id="pr-name" {...form.register("name")} /></FormField>
              <FormField label="Description" htmlFor="pr-desc" error={e.description?.message}><Textarea id="pr-desc" rows={3} {...form.register("description")} /></FormField>
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField label="Category" htmlFor="pr-cat"><Select id="pr-cat" {...form.register("category")}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></FormField>
                <FormField label="Price (ZAR)" htmlFor="pr-price" error={e.price?.message}><Input id="pr-price" inputMode="decimal" {...form.register("price")} /></FormField>
                <FormField label="Employee price" htmlFor="pr-emp" error={e.employeePrice?.message} hint="Optional"><Input id="pr-emp" inputMode="decimal" {...form.register("employeePrice")} /></FormField>
              </div>
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-navy">Sizes and variants</legend>
                {variants.fields.map((f, i) => (
                  <div key={f.id} className="grid grid-cols-[1fr_120px_auto] gap-2">
                    <Input aria-label={`Variant ${i + 1} label`} {...form.register(`variants.${i}.label` as const)} />
                    <Input aria-label={`Variant ${i + 1} stock`} inputMode="numeric" {...form.register(`variants.${i}.stock` as const)} />
                    <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove variant ${i + 1}`} disabled={variants.fields.length === 1} onClick={() => variants.remove(i)}><Trash2 /></Button>
                  </div>
                ))}
                {e.variants ? <p role="alert" className="text-sm text-danger-fg">Check the variant labels and stock levels.</p> : null}
                <Button type="button" size="sm" variant="link" onClick={() => variants.append({ id: createId("var"), label: "", stock: 0 })}><Plus /> Add variant</Button>
              </fieldset>
            </div>
            <div className="space-y-4">
              <Controller control={form.control} name="image" render={({ field }) => <ImagePicker value={field.value} onChange={field.onChange} label="Product image" />} />
              <FormField label="Status" htmlFor="pr-status"><Select id="pr-status" {...form.register("status")}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></Select></FormField>
              <label className="flex items-start gap-2 text-sm text-graphite"><input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-teal)]" {...form.register("employeeOnly")} /> Employee-only item (hidden from public visitors)</label>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={save.isPending}>Save product</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------------------------------------------- Catalogue */

function DemoNotice() {
  return (
    <p className="flex items-start gap-2 border border-line bg-offwhite px-4 py-3 text-sm text-slate">
      <Info className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden />
      Demonstration shop. Orders are recorded in this browser only. No payment is taken and nothing is shipped.
    </p>
  );
}

function ProductCard({ p, c, signedIn, admin, onEdit }: { p: Product; c: OrganisationConfig; signedIn: boolean; admin: boolean; onEdit: () => void }) {
  const status = useAppMutation({ mutationFn: (s: Product["status"]) => repositories.explore.setProductStatus(p.id, s), invalidate: ["explore"], success: "Product updated" });
  const stock = inStock(p);
  return (
    <li className="group relative">
      <Link href={`/explore/shop/${p.id}`} className="block">
        <div className="relative overflow-hidden border border-line">
          <ExploreImage image={p.images[0] ?? { kind: "demo", seed: 601, alt: p.name }} className="aspect-square w-full transition-transform duration-500 group-hover:scale-[1.03]" />
          <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5">
            {p.employeeOnly ? <Badge tone="info"><Lock className="size-3" /> Employees only</Badge> : null}
            {stock === 0 ? <Badge>Sold out</Badge> : null}
          </div>
        </div>
        <p className="mt-3 text-xs text-slate">{p.category}</p>
        <p className="text-[15px] text-navy group-hover:text-teal-strong">{p.name}</p>
        <div className="mt-1 text-sm"><Price p={p} c={c} signedIn={signedIn} /></div>
      </Link>
      {admin ? <div className="absolute top-3 right-3 bg-white/95"><AdminControls status={p.status} label={p.name} onEdit={onEdit} onStatus={(s) => status.mutate(s as Product["status"])} /></div> : null}
    </li>
  );
}

export function ShopPage() {
  const config = useExploreConfig();
  const products = useExploreProducts();
  const { signedIn, canShop } = useExploreAccess();
  const [category, setCategory] = useState<ProductCategory | "">("");
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<{ product?: Product } | null>(null);
  const c = config.data;
  if (!c) return <Container className="py-16"><Skeleton className="h-64" /></Container>;
  if (!c.enabledModules.shop || !sectionVisible(c, "shop", signedIn)) return <EmployeeGate title={sectionLabel(c, "shop")} />;
  const all = (products.data ?? []).filter((p) => showArchived || p.status !== "archived");
  const rows = all.filter((p) => (!category || p.category === category) && (!query || `${p.name} ${p.description}`.toLowerCase().includes(query.toLowerCase())));
  const grouped = CATEGORIES.map((cat) => ({ cat, items: rows.filter((p) => p.category === cat) })).filter((g) => g.items.length);

  return (
    <>
      <PageIntro eyebrow="Shop" title={sectionLabel(c, "shop")} description={`Official ${c.shortName} apparel, accessories and work essentials.${c.shop.employeePricing ? " Employee pricing applies when you are signed in." : ""}`}>
        <div className="mt-6 flex flex-wrap gap-3">
          {canShop ? <Button onClick={() => setEditing({})}><Plus /> New product</Button> : null}
          {signedIn ? <Button asChild variant="secondary"><Link href="/explore/shop/cart"><ShoppingBag /> Cart and orders</Link></Button> : null}
        </div>
      </PageIntro>
      <Container>
        <DemoNotice />
        <div className="mt-6 flex flex-col gap-3 border-y border-line py-4 lg:flex-row lg:items-center">
          <div role="group" aria-label="Category" className="flex flex-wrap gap-1.5">
            {(["", ...CATEGORIES] as const).map((cat) => (
              <button key={cat || "all"} type="button" aria-pressed={category === cat} onClick={() => setCategory(cat)} className={cn("h-8 border px-3 text-sm transition-colors", category === cat ? "border-navy bg-navy text-white" : "border-line text-graphite hover:border-steel")}>{cat || "All"}</button>
            ))}
          </div>
          <SearchField className="lg:ml-auto lg:w-64" value={query} onChange={setQuery} label="Search products" placeholder="Search products..." />
        </div>
        {canShop ? <label className="mt-3 flex items-center gap-2 text-sm text-slate"><input type="checkbox" className="size-4 accent-[var(--color-teal)]" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived</label> : null}
        <div className="py-8">
          {products.isPending ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4" role="status" aria-label="Loading">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="aspect-square" />)}</div>
          ) : rows.length === 0 ? (
            all.length ? <NoResults onReset={() => { setCategory(""); setQuery(""); }} /> : <EmptyState icon={Package} title="No products yet" description="Merchandise will appear here." />
          ) : (
            grouped.map((g) => (
              <section key={g.cat} aria-label={g.cat} className="mb-14">
                <Eyebrow>{g.cat}</Eyebrow>
                <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                  {g.items.map((p) => <ProductCard key={p.id} p={p} c={c} signedIn={signedIn} admin={canShop} onEdit={() => setEditing({ product: p })} />)}
                </ul>
              </section>
            ))
          )}
        </div>
      </Container>
      {editing ? <ProductDialog product={editing.product} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </>
  );
}

/* ------------------------------------------------------------------ Detail */

export function ProductDetail({ productId }: { productId: string }) {
  const config = useExploreConfig();
  const products = useExploreProducts();
  const { signedIn, canShop } = useExploreAccess();
  const add = useCartStore((s) => s.add);
  const cartLines = useCartStore((s) => s.lines);
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);
  const [editing, setEditing] = useState(false);
  const [added, setAdded] = useState(false);
  const c = config.data;
  if (!c || products.isPending) return <Container className="space-y-4 py-16" role="status" aria-label="Loading"><Skeleton className="h-96" /></Container>;
  if (!c.enabledModules.shop || !sectionVisible(c, "shop", signedIn)) return <EmployeeGate title={sectionLabel(c, "shop")} />;
  const p = products.data?.find((x) => x.id === productId);
  if (!p) return <Container className="py-20"><EmptyState title="Product not available" description="This product does not exist or is not visible to you." action={<Button asChild variant="secondary"><Link href="/explore/shop">Back to shop</Link></Button>} /></Container>;

  const variant = p.variants.find((v) => v.id === variantId) ?? (p.variants.length === 1 ? p.variants[0] : undefined);
  const inCart = variant ? (cartLines.find((l) => l.productId === p.id && l.variantId === variant.id)?.quantity ?? 0) : 0;
  const available = variant ? Math.max(0, variant.stock - inCart) : 0;
  const purchasable = p.status === "published";
  const images = p.images.length ? p.images : [{ kind: "demo" as const, seed: 601, alt: p.name }];

  const addToCart = () => {
    if (!variant) return;
    add({ productId: p.id, variantId: variant.id, quantity });
    setQuantity(1);
    setAdded(true);
  };

  return (
    <Container className="py-14">
      <Link href="/explore/shop" className="inline-flex items-center gap-2 text-sm text-slate hover:text-navy"><ArrowLeft className="size-4" /> Back to shop</Link>
      <div className="mt-8 grid gap-12 lg:grid-cols-2">
        <div>
          <ExploreImage image={images[Math.min(imageIndex, images.length - 1)] ?? images[0]!} priority className="aspect-square w-full border border-line" />
          {images.length > 1 ? (
            <div className="mt-3 flex gap-2">
              {images.map((img, i) => (
                <button key={i} type="button" aria-label={`Show image ${i + 1}`} aria-pressed={i === imageIndex} onClick={() => setImageIndex(i)} className={cn("size-20 border", i === imageIndex ? "border-navy" : "border-line")}>
                  <ExploreImage image={img} className="size-full" />
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div>
          <Eyebrow>{p.category}</Eyebrow>
          <h1 className="flex flex-wrap items-center gap-3 text-4xl font-light tracking-[-0.02em] text-navy">{p.name} {p.employeeOnly ? <Badge tone="info"><Lock className="size-3" /> Employees only</Badge> : null}</h1>
          <div className="mt-4"><Price p={p} c={c} signedIn={signedIn} large /></div>
          <p className="mt-6 text-[16px] leading-relaxed text-graphite">{p.description}</p>

          <fieldset className="mt-8">
            <legend className="mb-2 text-sm font-medium text-navy">{p.variants.length > 1 ? "Choose a size or variant" : "Variant"}</legend>
            <div className="flex flex-wrap gap-2">
              {p.variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={variant?.id === v.id}
                  disabled={v.stock === 0}
                  onClick={() => { setVariantId(v.id); setQuantity(1); setAdded(false); }}
                  className={cn("min-w-14 border px-3 py-2 text-sm transition-colors disabled:cursor-not-allowed disabled:text-steel disabled:line-through", variant?.id === v.id ? "border-navy bg-navy text-white" : "border-line text-graphite hover:border-steel")}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm text-slate" aria-live="polite">
              {variant ? (variant.stock === 0 ? "Sold out" : variant.stock <= 3 ? `Only ${variant.stock} left` : `${variant.stock} in stock`) : "Select a variant to see availability."}
            </p>
          </fieldset>

          {!signedIn ? (
            <p className="mt-8 flex items-center gap-2 bg-offwhite p-4 text-sm text-slate"><Lock className="size-4" aria-hidden /> <span><Link href="/" className="text-teal-strong underline">Sign in as an employee</Link> to order merchandise.</span></p>
          ) : !purchasable ? (
            <p className="mt-8 bg-offwhite p-4 text-sm text-slate">This product is not published, so it cannot be ordered.</p>
          ) : (
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <div className="flex items-center border border-line" role="group" aria-label="Quantity">
                <Button type="button" size="icon" variant="ghost" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((q) => q - 1)}><Minus /></Button>
                <span className="w-10 text-center text-sm tabular-nums" aria-live="polite">{quantity}</span>
                <Button type="button" size="icon" variant="ghost" aria-label="Increase quantity" disabled={!variant || quantity >= available} onClick={() => setQuantity((q) => q + 1)}><Plus /></Button>
              </div>
              <Button size="lg" disabled={!variant || available < quantity} onClick={addToCart}><ShoppingBag /> Add to cart</Button>
            </div>
          )}
          {variant && inCart && signedIn ? <p className="mt-3 text-sm text-slate">{inCart} already in your cart.</p> : null}
          {added ? (
            <p role="status" className="mt-4 flex items-center gap-2 text-sm text-teal-strong">
              <CheckCircle2 className="size-4" aria-hidden /> Added to cart. <Link href="/explore/shop/cart" className="underline">View cart</Link>
            </p>
          ) : null}
          {canShop ? <Button className="mt-8" variant="secondary" onClick={() => setEditing(true)}>Edit product</Button> : null}
          <div className="mt-10"><DemoNotice /></div>
        </div>
      </div>
      {editing ? <ProductDialog product={p} onOpenChange={setEditing} /> : null}
    </Container>
  );
}

/* -------------------------------------------------------- Cart and orders */

function OrderConfirmation({ order, c, onOpenChange }: { order: ShopOrder; c: OrganisationConfig; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Demo order confirmed" />
        <DialogBody className="space-y-3 text-center">
          <CheckCircle2 className="mx-auto size-10 text-teal" strokeWidth={1.4} />
          <p className="text-sm text-graphite">Reference <span className="font-medium text-navy">{order.reference}</span> · {formatMoney(order.total, c.currency)}</p>
          <p className="text-xs text-slate">This is a demonstration. No payment has been taken and no order has been sent for fulfilment.</p>
        </DialogBody>
        <DialogFooter><Button onClick={() => onOpenChange(false)}>Done</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CartPage() {
  const config = useExploreConfig();
  const products = useExploreProducts();
  const orders = useMyOrders();
  const { signedIn } = useExploreAccess();
  const { lines, setQuantity, remove, clear } = useCartStore();
  const [confirming, setConfirming] = useState(false);
  const [placed, setPlaced] = useState<ShopOrder | null>(null);
  const checkout = useAppMutation({
    mutationFn: () => repositories.explore.placeDemoOrder(lines),
    invalidate: ["explore"],
    onSuccess: (order) => { clear(); setConfirming(false); setPlaced(order); },
  });
  const c = config.data;
  if (!c || products.isPending) return <Container className="py-16" role="status" aria-label="Loading"><Skeleton className="h-64" /></Container>;
  if (!signedIn) return <EmployeeGate title="Cart" />;

  const rows = lines.map((l) => {
    const p = products.data?.find((x) => x.id === l.productId);
    const v = p?.variants.find((x) => x.id === l.variantId);
    return { l, p, v, price: p ? unitPrice(p, c, signedIn) : 0 };
  });
  const valid = rows.filter((r) => r.p && r.v && r.p.status === "published");
  const problems = rows.filter((r) => !r.p || !r.v || r.p.status !== "published" || r.l.quantity > (r.v?.stock ?? 0));
  const subtotal = valid.reduce((s, r) => s + r.price * r.l.quantity, 0);
  const saving = valid.reduce((s, r) => s + (r.p!.price - r.price) * r.l.quantity, 0);
  const myOrders = [...(orders.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <PageIntro eyebrow="Shop" title="Your cart" />
      <Container className="pb-10">
        <DemoNotice />
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_340px]">
          <section aria-label="Cart items">
            {rows.length === 0 ? (
              <EmptyState icon={ShoppingBag} title="Your cart is empty" description="Browse merchandise and add items here." action={<Button asChild><Link href="/explore/shop">Browse the shop</Link></Button>} />
            ) : (
              <ul className="divide-y divide-line border-y border-line">
                {rows.map(({ l, p, v, price }) => (
                  <li key={`${l.productId}-${l.variantId}`} className="flex gap-4 py-5">
                    {p ? <ExploreImage image={p.images[0] ?? { kind: "demo", seed: 601, alt: p.name }} className="size-24 shrink-0 border border-line" /> : <span className="size-24 shrink-0 bg-offwhite" />}
                    <div className="min-w-0 flex-1">
                      {p && v ? (
                        <>
                          <Link href={`/explore/shop/${p.id}`} className="text-[15px] text-navy hover:text-teal-strong">{p.name}</Link>
                          <p className="text-sm text-slate">{v.label} · {formatMoney(price, c.currency)} each</p>
                          {l.quantity > v.stock ? <p className="mt-1 text-sm text-danger-fg">Only {v.stock} in stock. Reduce the quantity.</p> : null}
                          {p.status !== "published" ? <p className="mt-1 text-sm text-danger-fg">No longer available.</p> : null}
                          <div className="mt-3 flex items-center gap-3">
                            <div className="flex items-center border border-line" role="group" aria-label={`Quantity for ${p.name} ${v.label}`}>
                              <Button size="icon-sm" variant="ghost" aria-label="Decrease quantity" disabled={l.quantity <= 1} onClick={() => setQuantity(l.productId, l.variantId, l.quantity - 1)}><Minus /></Button>
                              <span className="w-8 text-center text-sm tabular-nums">{l.quantity}</span>
                              <Button size="icon-sm" variant="ghost" aria-label="Increase quantity" disabled={l.quantity >= v.stock} onClick={() => setQuantity(l.productId, l.variantId, l.quantity + 1)}><Plus /></Button>
                            </div>
                            <Button size="sm" variant="ghost" onClick={() => remove(l.productId, l.variantId)}><Trash2 /> Remove</Button>
                          </div>
                        </>
                      ) : (
                        <>
                          <p className="text-[15px] text-navy">Unavailable item</p>
                          <Button size="sm" variant="ghost" className="mt-2" onClick={() => remove(l.productId, l.variantId)}><Trash2 /> Remove</Button>
                        </>
                      )}
                    </div>
                    <p className="text-sm text-navy tabular-nums">{formatMoney(price * l.quantity, c.currency)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <aside aria-label="Order summary" className="h-fit border border-line p-6 lg:sticky lg:top-24">
            <p className="text-lg text-navy">Order summary</p>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate">Items</dt><dd className="text-navy tabular-nums">{valid.reduce((n, r) => n + r.l.quantity, 0)}</dd></div>
              {saving > 0 ? <div className="flex justify-between"><dt className="text-slate">Employee saving</dt><dd className="text-teal-strong tabular-nums">−{formatMoney(saving, c.currency)}</dd></div> : null}
              <div className="flex justify-between"><dt className="text-slate">Delivery</dt><dd className="text-navy">Office collection</dd></div>
              <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="text-navy">Total</dt><dd className="font-medium text-navy tabular-nums">{formatMoney(subtotal, c.currency)}</dd></div>
            </dl>
            <Button className="mt-6 w-full" disabled={!valid.length || problems.length > 0} onClick={() => setConfirming(true)}>Place demo order</Button>
            {problems.length ? <p className="mt-2 text-xs text-danger-fg">Resolve the highlighted items to continue.</p> : null}
            <p className="mt-3 text-xs text-slate">Demo checkout only. No payment details are collected.</p>
          </aside>
        </div>
      </Container>

      <section aria-label="Order history" className="border-t border-line">
        <Container className="py-12">
          <Eyebrow>Demo order history</Eyebrow>
          {orders.isPending ? <Skeleton className="h-24" /> : myOrders.length === 0 ? (
            <p className="text-sm text-slate">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {myOrders.map((o) => (
                <li key={o.id} className="flex flex-col gap-2 py-4 md:flex-row md:items-center md:gap-6">
                  <span className="w-36 font-medium text-navy">{o.reference}</span>
                  <span className="w-32 text-sm text-slate">{formatDate(o.createdAt)}</span>
                  <span className="flex-1 text-sm text-graphite">{o.lines.map((l) => `${l.quantity} × ${l.name} (${l.variant})`).join(", ")}</span>
                  <span className="text-sm text-navy tabular-nums">{formatMoney(o.total, c.currency)}</span>
                  <Badge tone={o.status === "demo-confirmed" ? "teal" : "neutral"}>{o.status === "demo-confirmed" ? "Demo confirmed" : "Cancelled"}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Container>
      </section>

      {confirming ? (
        <Dialog open onOpenChange={setConfirming}>
          <DialogContent>
            <DialogHeader title="Place demo order?" description="This records a demonstration order in this browser and reduces demo stock." />
            <DialogBody className="space-y-2 text-sm">
              {valid.map((r) => <p key={`${r.l.productId}-${r.l.variantId}`} className="flex justify-between gap-4"><span>{r.l.quantity} × {r.p!.name} ({r.v!.label})</span><span className="tabular-nums">{formatMoney(r.price * r.l.quantity, c.currency)}</span></p>)}
              <p className="flex justify-between border-t border-line pt-2 font-medium text-navy"><span>Total</span><span className="tabular-nums">{formatMoney(subtotal, c.currency)}</span></p>
              <p className="pt-2 text-xs text-slate">No payment is taken. A real store would hand off to an approved payment provider here.</p>
            </DialogBody>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setConfirming(false)}>Cancel</Button>
              <Button pending={checkout.isPending} onClick={() => checkout.mutate()}>Confirm demo order</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
      {placed ? <OrderConfirmation order={placed} c={c} onOpenChange={(o) => !o && setPlaced(null)} /> : null}
    </>
  );
}
