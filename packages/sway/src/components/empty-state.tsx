import { cn } from "@workspace/ui";

interface EmptyStateProps {
  readonly icon?: React.ReactNode;
  readonly title: string;
  readonly description?: string;
  readonly action?: React.ReactNode;
  readonly className?: string;
}

/** SWAY's shared empty state: visual-first, one explanation, one action. */
export const EmptyState = ({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) => (
  <div
    className={cn(
      "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-14 text-center",
      className,
    )}
  >
    {icon ? (
      <div className="text-primary/60 bg-accent/50 flex size-12 items-center justify-center rounded-full">
        {icon}
      </div>
    ) : null}
    <p className="font-medium">{title}</p>
    {description ? (
      <p className="text-muted-foreground max-w-sm text-sm">{description}</p>
    ) : null}
    {action ? <div className="mt-2">{action}</div> : null}
  </div>
);
