import { cn } from "@/lib/utils";
import { fileExtension } from "../services/document-utils";

const STYLES: Record<string, [string, string]> = {
  pdf: ["PDF", "bg-[#d92d20]"],
  doc: ["DOC", "bg-[#2b6cd8]"],
  docx: ["DOC", "bg-[#2b6cd8]"],
  xls: ["XLS", "bg-[#1f8f4e]"],
  xlsx: ["XLSX", "bg-[#1f8f4e]"],
  csv: ["CSV", "bg-[#1f8f4e]"],
  ppt: ["PPT", "bg-[#e8590c]"],
  pptx: ["PPT", "bg-[#e8590c]"],
  png: ["IMG", "bg-teal"],
  jpg: ["IMG", "bg-teal"],
  jpeg: ["IMG", "bg-teal"],
  svg: ["IMG", "bg-teal"],
  txt: ["TXT", "bg-slate"],
};

export function FileTypeIcon({ name, className }: { name: string; className?: string }) {
  const [label, colour] = STYLES[fileExtension(name)] ?? ["FILE", "bg-steel"];
  return (
    <span aria-hidden className={cn("relative inline-flex h-7 w-6 shrink-0 flex-col justify-end border border-line bg-white", className)}>
      <span className="absolute top-0 right-0 size-2 border-b border-l border-line bg-offwhite" />
      <span className={cn("block px-[1px] py-[1px] text-center text-[6.5px] leading-none font-semibold tracking-tight text-white", colour)}>{label}</span>
    </span>
  );
}
