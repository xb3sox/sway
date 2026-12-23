import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

export const Logo = ({ className }: { className?: string }) => (
  <Icons.Logo aria-hidden className={cn("size-6 shrink-0", className)} />
);
