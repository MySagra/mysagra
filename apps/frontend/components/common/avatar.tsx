import { cn } from "@/lib/utils";

/** Two letters of the username, the same everywhere the user appears. */
export function initials(name: string) {
  const parts = name.trim().split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : name.trim().slice(0, 2);
  return letters.toUpperCase();
}

export function Avatar({ name, size = "md", className }: { name: string; size?: "md" | "lg" | "xl"; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-yellow font-heading font-bold text-ink",
        size === "md" && "size-8 text-xs",
        size === "lg" && "size-10 text-sm pointer-coarse:size-11",
        size === "xl" && "size-12 text-base",
        className
      )}
    >
      {initials(name)}
    </span>
  );
}
