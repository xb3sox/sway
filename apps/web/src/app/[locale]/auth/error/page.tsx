import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";

/** Our own limits: a clicked link that needs one more email can end here. */
const LIMITS = {
  EMAIL_LIMIT_REACHED: "auth:error.emailLimitReached",
  EMAIL_UNAVAILABLE: "auth:error.emailUnavailable",
  TOO_MANY_REQUESTS: "auth:error.tooManyRequests",
} as const;

const isLimit = (error = ""): error is keyof typeof LIMITS =>
  Object.hasOwn(LIMITS, error);

const AuthError = async ({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) => {
  const { error } = await searchParams;
  const { t } = await getTranslation({ ns: ["common", "auth"] });

  return (
    <div className="flex flex-col items-center justify-center gap-4">
      <Icons.CircleX
        className="text-destructive size-12"
        strokeWidth={1.5}
        aria-hidden
      />
      <h1 className="text-center text-2xl font-semibold tracking-tight text-balance">
        {t("error.general")}
      </h1>

      {isLimit(error) ? (
        <p className="text-center text-balance">{t(LIMITS[error])}</p>
      ) : (
        error && (
          <code className="bg-muted rounded-md px-2 py-0.5 font-mono">
            {error}
          </code>
        )
      )}

      <TurboLink
        href={pathsConfig.auth.login}
        className="text-foreground hover:text-primary inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
      >
        {t("goToLogin")}
      </TurboLink>
    </div>
  );
};

export default AuthError;
