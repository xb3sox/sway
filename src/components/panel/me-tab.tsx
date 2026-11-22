import { Bot, Brain, RefreshCw, SlidersHorizontal, Target, User } from "lucide-react";
import { useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useConversations, useProfile, useT } from "@/lib/hooks";
import { learnOpeners, learnStyle } from "@/lib/learn";

import { Rules } from "./rules";
import { AiSetup, GoalPicker, openTinderProfile } from "./shared";

import type { ReactNode } from "react";

const Section = ({
  icon,
  title,
  action,
  children,
}: {
  icon: ReactNode;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <Card className="gap-3 py-4">
    <CardHeader className="flex flex-row items-center justify-between px-4">
      <CardTitle className="flex items-center gap-1.5 text-sm">
        {icon} {title}
      </CardTitle>
      {action}
    </CardHeader>
    <CardContent className="px-4">{children}</CardContent>
  </Card>
);

/** Who you are (imported), your goal, SWAY's rules, what it learned, the AI. */
export const MeTab = () => {
  const { t } = useT();
  const profile = useProfile();
  const conversations = useConversations();
  const style = useMemo(() => learnStyle(conversations), [conversations]);
  const openers = useMemo(() => learnOpeners(conversations), [conversations]);

  return (
    <div className="flex flex-col gap-3">
      <Section
        icon={<User className="size-4" />}
        title={t("me.profile")}
        action={
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs"
            onClick={openTinderProfile}
          >
            <RefreshCw /> {t("me.reimport")}
          </Button>
        }
      >
        {profile ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">
              {profile.name}
              {profile.lookingFor ? (
                <span className="text-muted-foreground font-normal">
                  {" "}
                  · {profile.lookingFor}
                </span>
              ) : null}
            </p>
            <div className="flex flex-wrap gap-1">
              {profile.interests.map((i) => (
                <Badge key={i} variant="secondary">
                  {i}
                </Badge>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">{t("me.noProfile")}</p>
        )}
      </Section>

      <Section icon={<Target className="size-4" />} title={t("me.goal")}>
        <GoalPicker />
      </Section>

      <Section
        icon={<SlidersHorizontal className="size-4" />}
        title={t("me.rules")}
      >
        <Rules />
      </Section>

      <Section icon={<Brain className="size-4" />} title={t("me.memory")}>
        {style || openers.sent ? (
          <div className="flex flex-wrap gap-1.5">
            {style ? (
              <>
                <Badge variant="outline">
                  {t("me.words", { n: style.avgWords })}
                </Badge>
                <Badge variant="outline">
                  {style.emojiShare > 0.3
                    ? t("me.emojiOften")
                    : style.emojiShare > 0.08
                      ? t("me.emojiSome")
                      : t("me.emojiRare")}
                </Badge>
                <Badge variant="outline">
                  {style.arabicShare > 0.6
                    ? t("me.langAr")
                    : style.arabicShare > 0.2
                      ? t("me.langMix")
                      : t("me.langEn")}
                </Badge>
              </>
            ) : null}
            {openers.sent ? (
              <Badge variant="outline">
                {t("me.openers")}: {openers.replied}/{openers.sent}
              </Badge>
            ) : null}
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">{t("me.memoryEmpty")}</p>
        )}
      </Section>

      <Section icon={<Bot className="size-4" />} title={t("me.ai")}>
        <AiSetup />
      </Section>
    </div>
  );
};
