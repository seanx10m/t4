import type { ComponentProps, ReactNode } from "react";

export function DiscoveryList({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70 bg-background">
      {children}
    </div>
  );
}

export function DiscoveryListRow({
  icon,
  title,
  detail,
  description,
  actions,
  ...props
}: Omit<ComponentProps<"button">, "title" | "children" | "className"> & {
  readonly icon: ReactNode;
  readonly title: ReactNode;
  /** Muted text on the title's line. */
  readonly detail?: ReactNode;
  readonly description: ReactNode;
  /** Shown on hover and focus, always on touch. */
  readonly actions?: ReactNode;
}) {
  return (
    <div className="group flex w-full items-center hover:bg-accent/40">
      <button
        type="button"
        {...props}
        className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-64"
      >
        {icon}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-sm font-medium text-foreground">{title}</span>
            {detail ? (
              <span className="truncate text-xs text-muted-foreground">{detail}</span>
            ) : null}
          </span>
          <span className="truncate text-xs text-muted-foreground">{description}</span>
        </div>
      </button>
      {actions ? (
        <div className="flex shrink-0 items-center gap-0.5 pe-3 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
