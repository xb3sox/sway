import { useTranslation } from "@workspace/i18n";

/** Shown after every request for an email, so it tells nothing about one. */
export const EmailHint = () => {
  const { t } = useTranslation("auth");

  return (
    <p className="text-muted-foreground max-w-sm text-center text-sm text-balance">
      {t("emailMayNotArrive")}
    </p>
  );
};
