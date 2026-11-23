import { useEffect, useState } from "react";
import { storage as browserStorage } from "wxt/utils/storage";

import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Switch } from "@workspace/ui-web/switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui-web/tabs";

import { AccountCard } from "~/modules/sway/components/panel/account";
import { AiSetup } from "~/modules/sway/components/panel/ai-setup";
import {
  Card,
  ConfirmInline,
  ModePicker,
  ScreenHeader,
  Section,
  Segmented,
} from "~/modules/sway/components/panel/kit";
import {
  AskPicker,
  Boundaries,
  GoalPicker,
  StyleNotes,
  StylePicker,
  WhoPicker,
} from "~/modules/sway/components/panel/prefs";
import { openTinderProfile } from "~/modules/sway/components/panel/shared";
import { TasteView } from "~/modules/sway/components/panel/taste";
import { useAccount } from "~/modules/sway/lib/account";
import { useSwayFlags } from "~/modules/sway/lib/flags";
import {
  useAutomation,
  useProfile,
  useSetLocale,
  useSettings,
  useT,
} from "~/modules/sway/lib/hooks";
import { storage } from "~/modules/sway/lib/storage";

import type { Actions, Level } from "~/modules/sway/lib/storage";

const ACTION_ROWS: Array<[keyof Actions, Level[]]> = [
  ["swipe", ["auto", "off"]],
  ["chat", ["auto", "ask", "off"]],
  ["followUp", ["auto", "ask", "off"]],
  ["askOut", ["auto", "ask", "off"]],
];

const TABS = ["goal", "me", "safety", "app"] as const;
type SettingsTab = (typeof TABS)[number];

/** Everything adjustable, in four tabs: what you want, who you are, what SWAY may do, the app. */
export const SettingsScreen = () => {
  const { t, locale } = useT();
  const setLocale = useSetLocale();
  const settings = useSettings();
  const { paused } = useAutomation();
  const profile = useProfile();
  const [wipe, setWipe] = useState(false);
  const flags = useSwayFlags();
  const { user } = useAccount();
  const [tab, setTab] = useState<SettingsTab>("goal");

  const setAction = (key: keyof Actions, level: Level) =>
    void storage.setSettings({
      actions: { ...settings.actions, [key]: level },
    });

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader title={t("settings.title")} />

      <Tabs value={tab} onValueChange={(v: SettingsTab) => setTab(v)}>
        <TabsList className="w-full">
          {TABS.map((v) => (
            <TabsTrigger key={v} value={v}>
              {t(`settings.tab.${v}`)}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="goal" className="flex flex-col gap-6 pt-2">
          <Section title={t("goal.title")}>
            <span className="text-muted-foreground text-xs">
              {t("goal.sub")}
            </span>
            <GoalPicker />
          </Section>
          <Section title={t("who.title")}>
            <span className="text-muted-foreground text-xs">
              {t("who.sub")}
            </span>
            <WhoPicker />
          </Section>
          <Section title={t("ask.title")}>
            <span className="text-muted-foreground text-xs">
              {t("ask.sub")}
            </span>
            <AskPicker />
          </Section>
          <Section title={t("prefs.boundaries")}>
            <Boundaries />
          </Section>
        </TabsContent>

        <TabsContent value="me" className="flex flex-col gap-6 pt-2">
          <Section
            title={t("settings.profile")}
            action={
              <Button size="sm" variant="ghost" onClick={openTinderProfile}>
                <Icons.RefreshCw /> {t("settings.reimport")}
              </Button>
            }
          >
            <Card className="text-sm">
              {profile
                ? `${profile.name}${profile.lookingFor ? ` · ${profile.lookingFor}` : ""}`
                : t("settings.noProfile")}
            </Card>
          </Section>

          <Section title={t("taste.title")}>
            <TasteView />
          </Section>

          <Section title={t("style.title")}>
            <StylePicker />
            <StyleNotes />
            {flags.photos ? (
              <Card>
                <label
                  htmlFor="use-photos"
                  className="flex min-h-10 items-center justify-between gap-3"
                >
                  <span className="flex flex-col">
                    <span className="text-sm font-medium">
                      {t("style.photos")}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {t("style.photosDesc")}
                    </span>
                  </span>
                  <Switch
                    id="use-photos"
                    checked={settings.usePhotos}
                    onCheckedChange={(usePhotos) =>
                      void storage.setSettings({ usePhotos })
                    }
                  />
                </label>
              </Card>
            ) : null}
          </Section>
        </TabsContent>

        <TabsContent value="safety" className="flex flex-col gap-6 pt-2">
          <Section title={t("settings.automation")}>
            <ModePicker />
            <Card className="flex flex-col gap-3">
              <span className="text-muted-foreground text-xs">
                {t("settings.actionsDesc")}
              </span>
              {ACTION_ROWS.map(
                ([key, all]) =>
                  [
                    key,
                    all.filter((l) => flags.automation || l !== "auto"),
                  ] as const,
              )
                .filter(([, levels]) => levels.length > 1)
                .map(([key, levels]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-sm">{t(`action.${key}`)}</span>
                    <Segmented
                      className="w-44 shrink-0"
                      label={t(`action.${key}`)}
                      value={settings.actions[key]}
                      onChange={(v) => setAction(key, v)}
                      options={levels.map((l) => [l, t(`level.${l}`)])}
                    />
                  </div>
                ))}
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm">{t("settings.cap")}</span>
                <Segmented
                  className="w-44 shrink-0"
                  label={t("settings.cap")}
                  value={String(settings.autoSwipeCap)}
                  onChange={(v) =>
                    void storage.setSettings({ autoSwipeCap: Number(v) })
                  }
                  options={["25", "50", "100"].map((n) => [n, n])}
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex flex-col">
                  <span className="text-sm">{t("settings.superLikes")}</span>
                  <span className="text-muted-foreground text-xs">
                    {t("settings.superLikesDesc")}
                  </span>
                </span>
                <Segmented
                  className="w-44 shrink-0"
                  label={t("settings.superLikes")}
                  value={String(settings.superLikes)}
                  onChange={(v) =>
                    void storage.setSettings({ superLikes: Number(v) })
                  }
                  options={["0", "1", "3"].map((n) => [
                    n,
                    n === "0" ? t("level.off") : n,
                  ])}
                />
              </div>
            </Card>
          </Section>

          <Section title={t("settings.safety")}>
            <Card className="flex flex-col gap-3">
              <label
                htmlFor="pause-everything"
                className="flex min-h-10 items-center justify-between gap-3"
              >
                <span className="flex flex-col">
                  <span className="text-sm font-medium">
                    {t("settings.stop")}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {t("settings.stopDesc")}
                  </span>
                </span>
                <Switch
                  id="pause-everything"
                  checked={paused}
                  onCheckedChange={(on) =>
                    void storage.setAutomation({ paused: on })
                  }
                />
              </label>
              <span className="text-muted-foreground flex items-start gap-2 text-xs">
                <Icons.ShieldCheck className="text-success size-4 shrink-0" />{" "}
                {t("settings.shield")}
              </span>
            </Card>
          </Section>
        </TabsContent>

        <TabsContent value="app" className="flex flex-col gap-6 pt-2">
          <Section title={t("account.title")}>
            <AccountCard />
          </Section>

          <Section title={t("settings.ai.title")}>
            <Card>
              <AiSetup />
            </Card>
          </Section>

          <Section title={t("settings.language")}>
            <Segmented
              label={t("settings.language")}
              value={locale}
              onChange={(l) => void setLocale(l)}
              options={[
                ["en", "English"],
                ["ar", "العربية"],
              ]}
            />
          </Section>

          <Section title={t("settings.privacy")}>
            <span className="text-muted-foreground text-xs">
              {settings.cloudSync && user
                ? t("settings.privacySynced")
                : t("settings.privacyDesc")}
            </span>
            <Card>
              <label
                htmlFor="cloud-sync"
                className="flex min-h-10 items-center justify-between gap-3"
              >
                <span className="flex flex-col">
                  <span className="text-sm font-medium">
                    {t("settings.sync")}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {user ? t("settings.syncDesc") : t("settings.syncSignIn")}
                  </span>
                </span>
                <Switch
                  id="cloud-sync"
                  disabled={!user}
                  checked={settings.cloudSync && !!user}
                  onCheckedChange={(cloudSync) =>
                    void storage.setSettings({ cloudSync })
                  }
                />
              </label>
            </Card>
            <UsageConsent />
            {wipe ? (
              <ConfirmInline
                text={t("settings.wipeWarn")}
                confirm={t("settings.wipe")}
                onCancel={() => setWipe(false)}
                onConfirm={() => void storage.clearAll()}
              />
            ) : (
              <Button
                variant="outline"
                className="text-destructive"
                onClick={() => setWipe(true)}
              >
                <Icons.Trash2 /> {t("settings.wipe")}
              </Button>
            )}
          </Section>
        </TabsContent>
      </Tabs>
    </div>
  );
};

/** Read by the analytics and crash-report packages: off until turned on. */
const CONSENT_KEY = "local:telemetryConsent";

/** Opt-in: anonymous counts and crash reports. Never names or chats. */
const UsageConsent = () => {
  const { t } = useT();
  const [on, setOn] = useState(false);

  useEffect(() => {
    void browserStorage
      .getItem<boolean>(CONSENT_KEY)
      .then((v) => setOn(v === true));
    return browserStorage.watch<boolean>(CONSENT_KEY, (v) => setOn(v === true));
  }, []);

  return (
    <Card>
      <label
        htmlFor="usage-consent"
        className="flex min-h-10 items-center justify-between gap-3"
      >
        <span className="flex flex-col">
          <span className="text-sm font-medium">{t("settings.usage")}</span>
          <span className="text-muted-foreground text-xs">
            {t("settings.usageDesc")}
          </span>
        </span>
        <Switch
          id="usage-consent"
          checked={on}
          onCheckedChange={(value) =>
            void browserStorage.setItem(CONSENT_KEY, value)
          }
        />
      </label>
    </Card>
  );
};
