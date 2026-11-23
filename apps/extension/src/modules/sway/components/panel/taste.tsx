import { useState } from "react";

import { Badge } from "@workspace/ui-web/badge";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Switch } from "@workspace/ui-web/switch";

import {
  useConversations,
  useSettings,
  useT,
  useTaste,
} from "~/modules/sway/lib/hooks";
import { storage } from "~/modules/sway/lib/storage";
import {
  TASTE_READY,
  leanings,
  traitKind,
  traitValue,
  withChats,
} from "~/modules/sway/lib/taste";

import { Card, ConfirmInline } from "./kit";

import type { TranslationKey } from "~/modules/sway/lib/i18n";
import type { Trait } from "~/modules/sway/lib/taste";

/** A leaning this strong shows as "you like" / "you skip". */
const SHOWN = 0.4;

const KIND: Record<string, TranslationKey> = {
  lookingFor: "taste.kind.lookingFor",
  workout: "taste.kind.workout",
  pets: "taste.kind.pets",
  drinking: "taste.kind.drinking",
  smoking: "taste.kind.smoking",
  socialMedia: "taste.kind.socialMedia",
  diet: "taste.kind.diet",
  sleep: "taste.kind.sleep",
  education: "taste.kind.education",
  familyPlans: "taste.kind.familyPlans",
  communication: "taste.kind.communication",
  loveStyle: "taste.kind.loveStyle",
};

/**
 * What SWAY learned about the user's type, in plain words, with a way to
 * forget any of it. Built from their own swipes and their best chats.
 */
export const TasteView = () => {
  const { t } = useT();
  const taste = useTaste();
  const conversations = useConversations();
  const settings = useSettings();
  const [reset, setReset] = useState(false);

  const lean = leanings(withChats(taste, conversations));
  const likes = lean.filter(([, v]) => v > SHOWN).slice(0, 10);
  const skips = lean
    .filter(([, v]) => v < -SHOWN)
    .reverse()
    .slice(0, 6);
  const ready = taste.swipes >= TASTE_READY;
  const label = (trait: Trait) => {
    const key = KIND[traitKind(trait)];
    return key ? `${t(key)}: ${traitValue(trait)}` : traitValue(trait);
  };

  return (
    <div className="flex flex-col gap-3">
      <span className="text-muted-foreground text-xs">
        {taste.swipes
          ? t("taste.learned", { count: taste.swipes })
          : t("taste.empty")}
      </span>

      {likes.length ? (
        <Traits
          title={t("taste.likes")}
          traits={likes.map(([trait]) => trait)}
          label={label}
        />
      ) : null}
      {skips.length ? (
        <Traits
          title={t("taste.skips")}
          traits={skips.map(([trait]) => trait)}
          label={label}
        />
      ) : null}

      <Card>
        <label
          htmlFor="use-taste"
          className="flex min-h-10 items-center justify-between gap-3"
        >
          <span className="flex flex-col">
            <span className="text-sm font-medium">{t("taste.use")}</span>
            <span className="text-muted-foreground text-xs">
              {ready
                ? t("taste.useDesc")
                : t("taste.notYet", { count: TASTE_READY - taste.swipes })}
            </span>
          </span>
          <Switch
            id="use-taste"
            checked={settings.useTaste}
            onCheckedChange={(useTaste) =>
              void storage.setSettings({ useTaste })
            }
          />
        </label>
      </Card>

      {taste.swipes ? (
        reset ? (
          <ConfirmInline
            text={t("taste.resetWarn")}
            confirm={t("taste.reset")}
            onCancel={() => setReset(false)}
            onConfirm={() => {
              setReset(false);
              void storage.resetTaste();
            }}
          />
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground self-start"
            onClick={() => setReset(true)}
          >
            <Icons.RotateCcw /> {t("taste.reset")}
          </Button>
        )
      ) : null}
    </div>
  );
};

/** One group of learned traits; ✕ forgets a trait for good. */
const Traits = ({
  title,
  traits,
  label,
}: {
  title: string;
  traits: Trait[];
  label: (trait: Trait) => string;
}) => {
  const { t } = useT();
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium">{title}</span>
      <div className="flex flex-wrap gap-1.5">
        {traits.map((trait) => (
          <Badge key={trait} variant="secondary" className="gap-1 pe-1">
            {label(trait)}
            <button
              type="button"
              className="hover:text-destructive rounded-full"
              aria-label={t("taste.forget", { trait: label(trait) })}
              onClick={() => void storage.forgetTrait(trait)}
            >
              <Icons.X className="size-3" />
            </button>
          </Badge>
        ))}
      </div>
    </div>
  );
};
