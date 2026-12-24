"use client";

import { memo, useEffect } from "react";

import { SocialProvider as SocialProviderType } from "@workspace/auth";
import { useTranslation } from "@workspace/i18n";
import { Badge } from "@workspace/ui-web/badge";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Spinner } from "@workspace/ui-web/spinner";

import { pathsConfig } from "~/config/paths";
import { authClient, googleOneTapEnabled } from "~/lib/auth/client";
import { FormError } from "~/lib/query/failure-text";
import { useFormMutation } from "~/lib/query/use-form-mutation";

import { auth } from "../lib/api";

import type { Icon } from "@workspace/ui-web/icons";

interface SocialProvidersProps {
  readonly providers: SocialProviderType[];
  readonly redirectTo?: string;
  readonly context?: "signin" | "signup";
}

export const SocialIcons: Record<SocialProviderType, Icon> = {
  [SocialProviderType.GITHUB]: Icons.Github,
  [SocialProviderType.GOOGLE]: Icons.Google,
  [SocialProviderType.APPLE]: Icons.Apple,
};

const SocialProvider = ({
  provider,
  redirectTo,
  context,
  isSubmitting,
  onClick,
}: {
  provider: SocialProviderType;
  isSubmitting: boolean;
  onClick: () => void;
  context?: "signin" | "signup";
  redirectTo?: string;
}) => {
  const { t } = useTranslation("common");
  const Icon = SocialIcons[provider];

  useEffect(() => {
    if (provider === SocialProviderType.GOOGLE && googleOneTapEnabled) {
      void authClient.oneTap({
        context,
        callbackURL: redirectTo,
      });
    }
  }, [provider, context, redirectTo]);

  return (
    <Button
      key={provider}
      variant="outline"
      type="button"
      size="lg"
      className="relative flex-1 gap-2"
      disabled={isSubmitting}
      onClick={onClick}
    >
      {isSubmitting ? (
        <Spinner />
      ) : (
        <>
          <Icon className="size-5 dark:brightness-125" />
          <span className="leading-none capitalize">{provider}</span>
        </>
      )}

      {authClient.isLastUsedLoginMethod(provider) && (
        <Badge className="absolute -end-4 top-0 z-10 -translate-y-1/2 shadow-sm">
          {t("lastUsed")}
        </Badge>
      )}
    </Button>
  );
};

export const SocialProviders = memo<SocialProvidersProps>(
  ({ providers, redirectTo = pathsConfig.dashboard.user.index, context }) => {
    const signIn = useFormMutation(auth.mutations.signIn.social);

    return (
      <>
        <div className="flex flex-wrap gap-2">
          {Object.values(providers).map((provider) => (
            <SocialProvider
              key={provider}
              provider={provider}
              redirectTo={redirectTo}
              context={context}
              isSubmitting={
                signIn.isPending && signIn.variables.provider === provider
              }
              onClick={() =>
                signIn.mutate({
                  provider,
                  callbackURL: redirectTo,
                  errorCallbackURL: pathsConfig.auth.error,
                })
              }
            />
          ))}
        </div>
        <FormError error={signIn.error} />
      </>
    );
  },
);

SocialProviders.displayName = "SocialProviders";
