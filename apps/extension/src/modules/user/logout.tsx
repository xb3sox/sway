import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import { useSignOut } from "./use-sign-out";

export const Logout = ({
  className,
  onClick,
  ...props
}: React.ComponentProps<"button">) => {
  const { t } = useTranslation("auth");
  const signOut = useSignOut();

  return (
    <button
      className={cn(
        "flex w-full cursor-pointer items-center gap-1.5 text-start",
        className,
      )}
      // The menu item passes its own handler (it closes the menu): run both.
      onClick={(event) => {
        onClick?.(event);
        signOut.mutate();
      }}
      {...props}
    >
      <Icons.LogOut className="size-4" />
      {t("logout.cta")}
    </button>
  );
};
