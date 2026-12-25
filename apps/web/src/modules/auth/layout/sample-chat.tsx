import { Badge } from "@workspace/ui-web/badge";
import { Icons } from "@workspace/ui-web/icons";

import { getTranslation } from "~/lib/i18n";

/** The product in one picture: a chat with a draft, said to be a sample. */
export const SampleChat = async () => {
  const { t } = await getTranslation({ ns: "auth" });

  return (
    <figure className="flex w-full max-w-sm flex-col gap-3">
      <div className="bg-card flex flex-col gap-5 rounded-xl border p-5">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="bg-theirs text-theirs-foreground flex size-10 shrink-0 items-center justify-center rounded-full font-semibold"
          >
            {t("brand.sample.name").slice(0, 1)}
          </span>
          <span className="font-semibold">{t("brand.sample.name")}</span>
          <Badge variant="outline" className="ms-auto">
            {t("brand.sample.label")}
          </Badge>
        </div>
        <p className="bg-theirs text-theirs-foreground max-w-[85%] self-start rounded-2xl rounded-ss-sm px-4 py-2.5">
          {t("brand.sample.them")}
        </p>
        <div className="flex max-w-[85%] flex-col gap-1.5 self-end">
          <span className="flex items-center gap-1.5 self-end text-sm font-medium">
            <Icons.Pencil aria-hidden className="size-4" />
            {t("brand.sample.state")}
          </span>
          <p
            data-sample="draft"
            className="bg-draft text-draft-foreground rounded-2xl rounded-ee-sm px-4 py-2.5"
          >
            {t("brand.sample.draft")}
          </p>
        </div>
      </div>
      <figcaption className="text-muted-foreground text-center text-sm text-balance">
        {t("brand.sample.caption")}
      </figcaption>
    </figure>
  );
};
