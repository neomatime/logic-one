import * as React from "react";
import { cn } from "@/lib/utils";
import { DateInput, Select, TimeInput } from "./pickers";

const field =
  "w-full border border-line bg-white px-3 text-sm text-graphite placeholder:text-steel transition-colors duration-150 hover:border-steel focus-visible:border-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/25 disabled:cursor-not-allowed disabled:bg-offwhite disabled:opacity-70 aria-[invalid=true]:border-danger-fg";

/** Text input. `type="date"` and `type="time"` render the LOGIC ONE pickers instead of browser UI. */
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, type, ...props }, ref) {
  if (type === "date") return <DateInput ref={ref} className={className} {...props} />;
  if (type === "time") return <TimeInput ref={ref as unknown as React.Ref<HTMLSelectElement>} className={className} {...props} />;
  return <input ref={ref} type={type} className={cn(field, "h-10", className)} {...props} />;
});

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(field, "min-h-24 py-2.5 leading-relaxed", className)} {...props} />;
});

export { Select };

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-[13px] font-medium text-graphite", className)} {...props} />;
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const describedBy = error ? `${htmlFor}-error` : hint ? `${htmlFor}-hint` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {React.isValidElement<{ "aria-describedby"?: string; "aria-invalid"?: boolean }>(children)
        ? React.cloneElement(children, { "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })
        : children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-xs text-danger-fg">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-xs text-slate">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
