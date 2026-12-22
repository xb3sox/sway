import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { appConfig } from "~/config/app";
import { Card, HIT } from "~/modules/yovlo/components/panel/kit";
import { acceptDisclosure } from "~/modules/yovlo/lib/disclosure";
import { useT } from "~/modules/yovlo/lib/hooks";

const PRIVACY_URL = `${appConfig.url}/legal/privacy-policy`;

/**
 * Prominent data disclosure: what YOVLO reads and who gets it, accepted with
 * an explicit tap before Connect Tinder (and again when the practice changes).
 */
export const Disclosure = ({ onAccept }: { onAccept?: () => void }) => {
  const { t } = useT();
  const reads = [
    "disclosure.read.chats",
    "disclosure.read.profiles",
    "disclosure.read.names",
    "disclosure.read.photos",
  ] as const;
  const shares = ["disclosure.share.ai", "disclosure.share.cloud"] as const;

  return (
    <section
      aria-labelledby="disclosure-title"
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h1
          id="disclosure-title"
          className="text-xl font-semibold tracking-tight"
        >
          {t("disclosure.title")}
        </h1>
        <p className="text-muted-foreground text-sm">{t("disclosure.sub")}</p>
      </div>
      <Card className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">{t("disclosure.readTitle")}</h2>
        <ul className="flex flex-col gap-1.5">
          {reads.map((key) => (
            <li key={key} className="flex items-start gap-2 text-sm">
              <Icons.Eye
                aria-hidden
                className="text-primary mt-0.5 size-4 shrink-0"
              />
              <span className="min-w-0">{t(key)}</span>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">{t("disclosure.shareTitle")}</h2>
        <ul className="flex flex-col gap-1.5">
          {shares.map((key) => (
            <li key={key} className="flex items-start gap-2 text-sm">
              <Icons.Send
                aria-hidden
                className="text-primary mt-0.5 size-4 shrink-0 rtl:-scale-x-100"
              />
              <span className="min-w-0">{t(key)}</span>
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground text-xs">{t("disclosure.local")}</p>
      </Card>
      <a
        href={PRIVACY_URL}
        target="_blank"
        rel="noreferrer"
        className={cn(
          HIT,
          "text-primary inline-flex min-h-8 items-center text-sm underline underline-offset-4",
        )}
      >
        {t("disclosure.policy")}
      </a>
      <div className="mt-auto flex flex-col gap-2">
        <Button
          size="lg"
          className="h-auto min-h-11 whitespace-normal"
          onClick={() => void acceptDisclosure().then(() => onAccept?.())}
        >
          <Icons.Check /> {t("disclosure.accept")}
        </Button>
        <p className="text-muted-foreground text-center text-xs">
          {t("disclosure.later")}
        </p>
      </div>
    </section>
  );
};
