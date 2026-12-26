import { cn } from "@/lib/utils";

/** Initials avatar for blog authors (posts store a name and role, not a photo). */
export function AuthorAvatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span aria-hidden="true" className={cn("grid shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,var(--color-primary),var(--color-primary-dark))] font-bold text-white ring-2 ring-white", className)}>
      {initials || "•"}
    </span>
  );
}
