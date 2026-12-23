import { cn } from "@workspace/ui";

export const DashboardInset = ({
  className,
  children,
}: React.ComponentProps<"div">) => {
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-7xl flex-1 flex-col items-start gap-6 p-6 lg:p-8",
        className,
      )}
    >
      {children}
    </div>
  );
};
