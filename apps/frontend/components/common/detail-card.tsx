import { cn } from "@/lib/utils";

/** The right-hand editor surface: header, form sections, sticky action bar. */
export function DetailCard({
  title,
  subtitle,
  badge,
  children,
  footer,
  className,
}: {
  title: string;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-lg border border-border bg-card", className)}>
      <header className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4 sm:px-6">
        <div className="mr-auto min-w-0">
          <h2 className="truncate text-xl">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {badge}
      </header>
      <div className="grid gap-7 px-5 py-6 sm:px-6">{children}</div>
      {footer && (
        <footer className="sticky bottom-0 flex flex-wrap max-lg:bottom-[calc(4.75rem+env(safe-area-inset-bottom))] items-center gap-2 rounded-b-lg border-t border-border bg-card/95 px-5 py-3 backdrop-blur-sm sm:px-6">
          {footer}
        </footer>
      )}
    </section>
  );
}

export function FormSection({ title, description, children }: { title?: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4">
      {title && (
        <div>
          <h3 className="font-heading text-sm font-bold">{title}</h3>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      )}
      {children}
    </div>
  );
}

/** Empty right pane: what to do next, never just "nothing selected". */
export function DetailPlaceholder({ icon, title, body, action }: { icon: React.ReactNode; title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-[24rem] flex-col items-center justify-center rounded-lg border border-dashed border-border px-6 py-16 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-md bg-yellow-soft">{icon}</span>
      <p className="font-heading text-lg font-bold">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
