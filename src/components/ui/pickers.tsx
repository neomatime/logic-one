"use client";

import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isValid, parse, startOfMonth, startOfWeek } from "date-fns";
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Popover as PopoverPrimitive, Select as SelectPrimitive } from "radix-ui";
import * as React from "react";
import { cn } from "@/lib/utils";

/*
 * LOGIC ONE dropdown, date and time pickers.
 *
 * Each picker renders a hidden native element that carries `name`, `ref` and the
 * value, so it works both as a controlled component (`value`/`onChange`) and with
 * React Hook Form's `register()`. The visible UI is fully custom and hard-edged.
 */

const fieldClass =
  "flex h-10 w-full items-center gap-2 border border-line bg-white px-3 text-left text-sm text-graphite transition-colors duration-150 hover:border-steel focus-visible:border-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/25 disabled:cursor-not-allowed disabled:bg-offwhite disabled:opacity-70 aria-[invalid=true]:border-danger-fg data-[placeholder]:text-steel";

function assignRef<T>(ref: React.ForwardedRef<T>, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

/** Sets a native element's value and fires the event React listens to, so onChange/register see it. */
function emitNativeChange(el: HTMLInputElement | HTMLSelectElement | null, value: string) {
  if (!el) return;
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}

function textOf(node: React.ReactNode): string {
  return React.Children.toArray(node)
    .map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : React.isValidElement<{ children?: React.ReactNode }>(c) ? textOf(c.props.children) : ""))
    .join("");
}

/** Splits accessibility/test props (go to the visible control) from form props (go to the hidden element). */
function splitProps<T extends Record<string, unknown>>(props: T) {
  const visible: Record<string, unknown> = {};
  const rest: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("aria-") || k.startsWith("data-") || k === "title" || k === "autoFocus") visible[k] = v;
    else rest[k] = v;
  }
  return { visible, rest };
}

/* Select ---------------------------------------------------------------------- */

const EMPTY = "__l1_empty__";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, value, defaultValue, onChange, id, disabled, name, required, onBlur: _onBlur, ...props },
  ref,
) {
  const options = React.Children.toArray(children)
    .filter((c): c is React.ReactElement<React.OptionHTMLAttributes<HTMLOptionElement>> => React.isValidElement(c) && c.type === "option")
    .map((o) => {
      const label = textOf(o.props.children);
      return { value: o.props.value !== undefined ? String(o.props.value) : label, label, disabled: !!o.props.disabled };
    });
  const native = React.useRef<HTMLSelectElement | null>(null);
  const [uncontrolled, setUncontrolled] = React.useState<string | null>(null);
  const controlled = value !== undefined;
  const current = controlled ? String(value) : (uncontrolled ?? (defaultValue !== undefined ? String(defaultValue) : (options[0]?.value ?? "")));
  const selected = options.find((o) => o.value === current);
  const { visible } = splitProps(props);

  return (
    <div className={cn("relative", className)}>
      <select
        ref={(el) => {
          native.current = el;
          assignRef(ref, el);
          if (el && !controlled && uncontrolled === null && el.value !== "") setUncontrolled(el.value);
        }}
        name={name}
        required={required}
        disabled={disabled}
        {...(controlled ? { value: String(value) } : { defaultValue })}
        onChange={(e) => {
          if (!controlled) setUncontrolled(e.target.value);
          onChange?.(e);
        }}
        aria-hidden
        tabIndex={-1}
        className="pointer-events-none absolute h-px w-px opacity-0"
      >
        {children}
      </select>
      <SelectPrimitive.Root value={current === "" ? EMPTY : current} disabled={disabled} onValueChange={(v) => emitNativeChange(native.current, v === EMPTY ? "" : v)}>
        <SelectPrimitive.Trigger id={id} className={fieldClass} {...visible}>
          <span className="min-w-0 flex-1 truncate">
            <SelectPrimitive.Value>{selected?.label ?? ""}</SelectPrimitive.Value>
          </span>
          <ChevronDown className="size-4 shrink-0 text-slate" aria-hidden />
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={4}
            className="l1-menu z-[60] max-h-[min(360px,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden border border-line bg-white shadow-pop"
          >
            <SelectPrimitive.Viewport className="py-1">
              {options.map((o) => (
                <SelectPrimitive.Item
                  key={o.value || EMPTY}
                  value={o.value === "" ? EMPTY : o.value}
                  disabled={o.disabled}
                  className="relative flex cursor-pointer items-center py-2 pr-3 pl-8 text-sm whitespace-pre text-graphite outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-45 data-[highlighted]:bg-offwhite data-[state=checked]:font-medium data-[state=checked]:text-navy"
                >
                  <SelectPrimitive.ItemIndicator className="absolute left-2.5">
                    <Check className="size-4 text-teal" />
                  </SelectPrimitive.ItemIndicator>
                  <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </div>
  );
});

/* Date picker ------------------------------------------------------------------ */

const ISO = "yyyy-MM-dd";
const DISPLAY = "dd MMM yyyy";
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function parseTyped(text: string): Date | null {
  const t = text.trim();
  for (const pattern of [ISO, DISPLAY, "d MMM yyyy", "dd/MM/yyyy", "d/M/yyyy"]) {
    const d = parse(t, pattern, new Date());
    if (isValid(d) && d.getFullYear() > 1900 && format(d, pattern) === t) return d;
  }
  return null;
}

function CalendarGrid({ selected, onSelect, min, max }: { selected: Date | null; onSelect: (d: Date) => void; min?: string; max?: string }) {
  const [month, setMonth] = React.useState(() => startOfMonth(selected ?? new Date()));
  const [focus, setFocus] = React.useState<Date>(() => selected ?? new Date());
  const grid = React.useRef<HTMLDivElement>(null);
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const days: Date[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const outOfRange = (d: Date) => (min ? format(d, ISO) < min : false) || (max ? format(d, ISO) > max : false);
  const today = new Date();

  const move = (delta: number) => {
    const next = addDays(focus, delta);
    setFocus(next);
    if (!isSameMonth(next, month)) setMonth(startOfMonth(next));
    requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>(`[data-day="${format(next, ISO)}"]`)?.focus());
  };

  return (
    <div className="w-[284px] p-3">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label="Previous month" onClick={() => setMonth((m) => addMonths(m, -1))} className="inline-flex size-8 items-center justify-center text-slate hover:bg-offwhite hover:text-navy">
          <ChevronLeft className="size-4" />
        </button>
        <p className="text-sm font-medium text-navy" aria-live="polite">{format(month, "MMMM yyyy")}</p>
        <button type="button" aria-label="Next month" onClick={() => setMonth((m) => addMonths(m, 1))} className="inline-flex size-8 items-center justify-center text-slate hover:bg-offwhite hover:text-navy">
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] font-medium tracking-wider text-steel uppercase" aria-hidden>
        {WEEKDAYS.map((w) => <span key={w} className="py-1">{w}</span>)}
      </div>
      <div ref={grid} role="grid" aria-label={format(month, "MMMM yyyy")} className="grid grid-cols-7">
        {days.map((d) => {
          const isSel = selected ? isSameDay(d, selected) : false;
          const isToday = isSameDay(d, today);
          const disabled = outOfRange(d);
          return (
            <button
              key={d.toISOString()}
              type="button"
              role="gridcell"
              data-day={format(d, ISO)}
              aria-selected={isSel}
              aria-label={format(d, "EEEE d MMMM yyyy")}
              disabled={disabled}
              tabIndex={isSameDay(d, focus) ? 0 : -1}
              onClick={() => onSelect(d)}
              onKeyDown={(e) => {
                const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
                if (delta) {
                  e.preventDefault();
                  move(delta);
                }
              }}
              className={cn(
                "m-px flex h-9 items-center justify-center text-sm transition-colors duration-100 disabled:pointer-events-none disabled:opacity-35",
                isSel ? "bg-teal font-medium text-white" : isToday ? "border border-teal text-navy hover:bg-mist" : isSameMonth(d, month) ? "text-graphite hover:bg-offwhite" : "text-steel hover:bg-offwhite",
              )}
            >
              {format(d, "d")}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const DateInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function DateInput(
  { className, value, defaultValue, onChange, id, disabled, name, min, max, placeholder, onBlur: _onBlur, type: _type, ...props },
  ref,
) {
  const native = React.useRef<HTMLInputElement | null>(null);
  const controlled = value !== undefined;
  const [uncontrolled, setUncontrolled] = React.useState<string | null>(null);
  const current = controlled ? String(value ?? "") : (uncontrolled ?? (defaultValue !== undefined ? String(defaultValue) : ""));
  const selected = current ? parse(current, ISO, new Date()) : null;
  const [text, setText] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState(false);
  const { visible } = splitProps(props);
  const shown = text ?? (selected && isValid(selected) ? format(selected, DISPLAY) : "");

  const commit = (iso: string) => {
    setText(null);
    emitNativeChange(native.current, iso);
  };

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <div className={cn("relative", className)}>
        <input
          ref={(el) => {
            native.current = el;
            assignRef(ref, el);
            if (el && !controlled && uncontrolled === null && el.value) setUncontrolled(el.value);
          }}
          type="hidden"
          name={name}
          {...(controlled ? { value: current } : { defaultValue })}
          onInput={(e) => {
            const v = (e.target as HTMLInputElement).value;
            if (!controlled) setUncontrolled(v);
            onChange?.(e as unknown as React.ChangeEvent<HTMLInputElement>);
          }}
          onChange={() => undefined}
        />
        <PopoverPrimitive.Anchor asChild>
          <div className={cn(fieldClass, "p-0 focus-within:border-teal focus-within:ring-2 focus-within:ring-teal/25")} aria-invalid={visible["aria-invalid"] as boolean | undefined}>
            <input
              id={id}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              disabled={disabled}
              placeholder={placeholder ?? "DD MMM YYYY"}
              value={shown}
              onChange={(e) => {
                const t = e.target.value;
                setText(t);
                if (t === "") commit("");
                else {
                  const d = parseTyped(t);
                  if (d) emitNativeChange(native.current, format(d, ISO));
                }
              }}
              onBlur={() => setText(null)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" && (e.altKey || !shown)) {
                  e.preventDefault();
                  setOpen(true);
                }
              }}
              className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-graphite placeholder:text-steel focus:outline-none disabled:cursor-not-allowed"
              {...visible}
            />
            <PopoverPrimitive.Trigger asChild>
              <button type="button" disabled={disabled} aria-label={open ? "Close calendar" : "Open calendar"} className="inline-flex h-full w-10 shrink-0 items-center justify-center border-l border-line text-slate hover:bg-offwhite hover:text-navy disabled:pointer-events-none">
                <Calendar className="size-4" />
              </button>
            </PopoverPrimitive.Trigger>
          </div>
        </PopoverPrimitive.Anchor>
      </div>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content align="start" sideOffset={4} className="l1-menu z-[60] border border-line bg-white shadow-pop focus:outline-none" onOpenAutoFocus={(e) => {
          e.preventDefault();
          requestAnimationFrame(() => (document.querySelector<HTMLButtonElement>("[data-radix-popper-content-wrapper] [role=gridcell][tabindex='0']"))?.focus());
        }}>
          <CalendarGrid
            selected={selected && isValid(selected) ? selected : null}
            min={typeof min === "string" ? min : undefined}
            max={typeof max === "string" ? max : undefined}
            onSelect={(d) => {
              commit(format(d, ISO));
              setOpen(false);
            }}
          />
          <div className="flex items-center justify-between border-t border-line px-3 py-2">
            <button type="button" className="text-sm text-slate hover:text-navy" onClick={() => { commit(""); setOpen(false); }}>Clear</button>
            <button type="button" className="text-sm font-medium text-teal-strong hover:text-navy" onClick={() => { commit(format(new Date(), ISO)); setOpen(false); }}>Today</button>
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
});

/* Time picker (15-minute steps, LOGIC ONE dropdown) ------------------------------ */

const TIMES = Array.from({ length: (21 - 6) * 4 + 1 }, (_, i) => {
  const minutes = 6 * 60 + i * 15;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

export const TimeInput = React.forwardRef<HTMLSelectElement, React.InputHTMLAttributes<HTMLInputElement>>(function TimeInput({ type: _type, min: _min, max: _max, step: _step, ...props }, ref) {
  return (
    <Select ref={ref} {...(props as React.SelectHTMLAttributes<HTMLSelectElement>)}>
      {TIMES.map((t) => <option key={t} value={t}>{t}</option>)}
    </Select>
  );
});
