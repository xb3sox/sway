import { useState } from "react";

import { cn } from "@workspace/ui";
import { ThemeMode } from "@workspace/ui";
import { Button, buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui-web/tabs";
import { toast } from "@workspace/ui-web/toast";

import { appConfig } from "~/config/app";
import { StorageKey, useStorage } from "~/lib/storage";
import { AccountCard } from "~/modules/yovlo/components/panel/account";
import { AiSetup } from "~/modules/yovlo/components/panel/ai-setup";
import {
  CloudConsent,
  UsageConsent,
} from "~/modules/yovlo/components/panel/consent";
import { ExploreHubsPicker } from "~/modules/yovlo/components/panel/hubs";
import {
  AutoConfirm,
  Card,
  ConfirmInline,
  HIT,
  ModePicker,
  ScreenHeader,
  Section,
  Segmented,
  SettingRow,
  SwitchRow,
} from "~/modules/yovlo/components/panel/kit";
import {
  AskPicker,
  Boundaries,
  GoalPicker,
  StyleNotes,
  StylePicker,
  WhoPicker,
} from "~/modules/yovlo/components/panel/prefs";
import { openTinderProfile } from "~/modules/yovlo/components/panel/shared";
import { SitesCard } from "~/modules/yovlo/components/panel/sites";
import { TasteView } from "~/modules/yovlo/components/panel/taste";
import { YourData } from "~/modules/yovlo/components/panel/your-data";
import { useAccount } from "~/modules/yovlo/lib/account";
import { downloadExport } from "~/modules/yovlo/lib/export";
import { useYovloFlags } from "~/modules/yovlo/lib/flags";
import { helpUrl } from "~/modules/yovlo/lib/help";
import {
  useAutomation,
  useProfile,
  useSetLocale,
  useSettings,
  useT,
} from "~/modules/yovlo/lib/hooks";
import { modeOf, needsRiskAck, storage } from "~/modules/yovlo/lib/storage";
import {
  deleteAllData,
  setCloudSync,
  useCloudCopy,
} from "~/modules/yovlo/lib/sync";
import {
  reportRestriction,
  setPaused,
  trackModeChange,
} from "~/modules/yovlo/lib/telemetry";

import type { Actions, Level } from "~/modules/yovlo/lib/storage";

const ACTION_ROWS: Array<[keyof Actions, Level[]]> = [
  ["swipe", ["auto", "off"]],
  ["chat", ["auto", "ask", "off"]],
  ["followUp", ["auto", "ask", "off"]],
  ["askOut", ["auto", "ask", "off"]],
];

const TABS = ["goal", "me", "safety", "app"] as const;
type SettingsTab = (typeof TABS)[number];

/** Everything adjustable, in four tabs: what you want, who you are, what YOVLO may do, the app. */
export const SettingsScreen = ({
  initialTab = "goal",
}: {
  initialTab?: SettingsTab;
}) => {
  const { t, locale } = useT();
  const setLocale = useSetLocale();
  const settings = useSettings();
  const { paused } = useAutomation();
  const profile = useProfile();
  const [wipe, setWipe] = useState(false);
  const flags = useYovloFlags();
  const { user } = useAccount();
  const { place: cloud, isOn: isSyncing } = useCloudCopy();
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  // An "auto" level waiting for the one-time Tinder risk checkbox.
  // Only the key is held: confirming applies it to the actions saved by then.
  const [pending, setPending] = useState<keyof Actions | null>(null);

  const saveActions = (actions: Actions, riskAccepted?: true) => {
    setPending(null);
    trackModeChange(modeOf(settings.actions), modeOf(actions));
    void storage.setSettings({
      actions,
      ...(riskAccepted && { riskAccepted }),
    });
  };

  const setAction = (key: keyof Actions, level: Level) => {
    const actions = { ...settings.actions, [key]: level };
    if (level === "auto" && needsRiskAck(settings.riskAccepted, actions))
      return setPending(key);
    saveActions(actions);
  };

  /** The panel goes back to first run after this: a failure is a toast. */
  const deleteAll = async () => {
    const left = await deleteAllData(user?.id ?? null).catch(() => null);
    if (left === "done") return;
    toast.add({
      type: "error",
      ...(left === null
        ? { title: t("settings.wipeFailed") }
        : {
            title: t("settings.wipeCloudFailed"),
            description: t(
              left === "waiting"
                ? "settings.wipeCloudRetry"
                : "settings.data.copyKept",
            ),
            timeout: 15_000,
          }),
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader title={t("settings.title")} />

      <Tabs value={tab} onValueChange={(v: SettingsTab) => setTab(v)}>
        <TabsList className="w-full [scrollbar-width:none] justify-start overflow-x-auto group-data-horizontal/tabs:h-11">
          {TABS.map((v) => (
            <TabsTrigger
              key={v}
              value={v}
              title={t(`settings.tab.${v}`)}
              // The tap area also covers the track's padding: 44 px in all.
              className="text-foreground/75 shrink-0 before:absolute before:inset-x-0 before:-inset-y-1"
            >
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
              <Button
                size="sm"
                variant="ghost"
                className={HIT}
                onClick={openTinderProfile}
              >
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
                <SwitchRow
                  id="use-photos"
                  label={t("style.photos")}
                  desc={t("style.photosDesc")}
                  checked={settings.usePhotos}
                  onCheckedChange={(usePhotos) =>
                    void storage.setSettings({ usePhotos })
                  }
                />
              </Card>
            ) : null}
          </Section>
        </TabsContent>

        <TabsContent value="safety" className="flex flex-col gap-6 pt-2">
          <Section title={t("settings.safety")}>
            <Card className="flex flex-col gap-3">
              <SwitchRow
                id="pause-everything"
                label={t("settings.stop")}
                desc={t("settings.stopDesc")}
                checked={paused}
                onCheckedChange={(on) => void setPaused(on, "settings")}
              />
              <span className="text-muted-foreground flex items-start gap-2 text-xs">
                <Icons.ShieldCheck className="text-success size-4 shrink-0" />{" "}
                {t("settings.shield")}
              </span>
              <ReportRestriction />
            </Card>
          </Section>

          <Section title={t("settings.automation")}>
            <ModePicker />
            <Card className="flex flex-col gap-3">
              {flags.region ? (
                <span className="text-muted-foreground text-xs">
                  {t("settings.actionsDesc")}
                </span>
              ) : null}
              {ACTION_ROWS.map(
                ([key, all]) =>
                  [
                    key,
                    all.filter((l) => flags.automation || l !== "auto"),
                  ] as const,
              )
                .filter(([, levels]) => levels.length > 1)
                .map(([key, levels]) => (
                  <SettingRow key={key} label={t(`action.${key}`)}>
                    <Segmented
                      className="w-44 shrink-0"
                      label={t(`action.${key}`)}
                      value={settings.actions[key]}
                      onChange={(v) => setAction(key, v)}
                      options={levels.map((l) => [l, t(`level.${l}`)])}
                    />
                  </SettingRow>
                ))}
              {pending ? (
                <AutoConfirm
                  label={t("settings.automation")}
                  warn={t("mode.autoWarn")}
                  cta={t("mode.autoOn")}
                  onConfirm={() =>
                    saveActions(
                      { ...settings.actions, [pending]: "auto" },
                      true,
                    )
                  }
                  onCancel={() => setPending(null)}
                />
              ) : null}
              <SettingRow
                label={t("settings.autoTo")}
                desc={t("settings.autoToDesc")}
                isHidden={!flags.region}
              >
                <Segmented
                  className="w-full"
                  label={t("settings.autoTo")}
                  value={settings.autoTo}
                  onChange={(autoTo) => void storage.setSettings({ autoTo })}
                  options={(["both", "new", "replies"] as const).map((v) => [
                    v,
                    t(`autoTo.${v}`),
                  ])}
                />
              </SettingRow>
              <SettingRow label={t("settings.cap")} isHidden={!flags.region}>
                <Segmented
                  className="w-44 shrink-0"
                  label={t("settings.cap")}
                  value={String(settings.autoSwipeCap)}
                  onChange={(v) =>
                    void storage.setSettings({ autoSwipeCap: Number(v) })
                  }
                  options={["25", "50", "100"].map((n) => [n, n])}
                />
              </SettingRow>
              <SettingRow
                label={t("settings.superLikes")}
                desc={t("settings.superLikesDesc")}
                isHidden={!flags.region}
              >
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
              </SettingRow>
            </Card>
          </Section>

          {flags.region ? (
            <Section title={t("hubs.pick")} description={t("hubs.pickDesc")}>
              <ExploreHubsPicker />
            </Section>
          ) : null}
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

          <Section title={t("site.title")} description={t("site.desc")}>
            <SitesCard />
          </Section>

          <Section title={t("settings.language")}>
            <Segmented
              label={t("settings.language")}
              value={locale}
              onChange={(l) => void setLocale(l)}
              options={[
                ["en", "English"],
                ["ar", "العربية"],
                ["es", "Español"],
              ]}
            />
          </Section>

          <AppearanceSection />

          <Section
            title={t("settings.privacy")}
            description={
              cloud === "device"
                ? t("settings.privacyDesc")
                : cloud === "synced"
                  ? t("settings.privacySynced")
                  : t(`settings.data.${cloud}`)
            }
          >
            <Card className="flex flex-col gap-3">
              <SwitchRow
                id="cloud-sync"
                label={t("settings.sync")}
                desc={user ? t("settings.syncDesc") : t("settings.syncSignIn")}
                disabled={!user}
                checked={isSyncing}
                onCheckedChange={(on) => {
                  if (user) void setCloudSync(user.id, on);
                }}
              />
              <CloudConsent />
            </Card>
            <YourData cloud={cloud} />
            <UsageConsent />
            <Card>
              <SettingRow
                label={t("settings.export")}
                desc={t("settings.exportDesc")}
              >
                <Button
                  variant="outline"
                  className={HIT}
                  onClick={() => void downloadExport()}
                >
                  <Icons.Download /> {t("settings.export")}
                </Button>
              </SettingRow>
            </Card>
          </Section>

          <Section
            title={t("settings.help")}
            description={t("settings.helpDesc")}
          >
            <a
              href={helpUrl(appConfig.url, {
                version: appConfig.version,
                locale,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "outline" }), HIT)}
            >
              <Icons.LifeBuoy /> {t("settings.help")}
            </a>
          </Section>

          <Section
            title={t("settings.danger")}
            description={t("settings.dangerDesc")}
          >
            <Card className="border-destructive/40">
              {wipe ? (
                <ConfirmInline
                  text={t(
                    user ? "settings.wipeWarnCloud" : "settings.wipeWarnLocal",
                  )}
                  confirm={t("settings.wipe")}
                  onCancel={() => setWipe(false)}
                  onConfirm={() => void deleteAll()}
                />
              ) : (
                <Button
                  variant="outline"
                  className={cn(
                    HIT,
                    "text-destructive dark:bg-background dark:hover:bg-muted w-full",
                  )}
                  onClick={() => setWipe(true)}
                >
                  <Icons.Trash2 /> {t("settings.wipe")}
                </Button>
              )}
            </Card>
          </Section>

          <p className="text-muted-foreground text-xs">
            {t("settings.notAffiliated")}
          </p>
        </TabsContent>
      </Tabs>
    </div>
  );
};

/** Tinder limited or warned the account: one tap records it (no details). */
const ReportRestriction = () => {
  const { t } = useT();
  const [done, setDone] = useState<"sent" | "off" | null>(null);
  const [busy, setBusy] = useState(false);

  const report = async () => {
    setBusy(true); // one report per tap, even on a double click
    // Usage stats off: nothing is sent, the panel says so, and a retry stays.
    setDone((await reportRestriction()) ? "sent" : "off");
    setBusy(false);
  };

  if (done === "sent")
    return (
      <p role="status" className="text-muted-foreground text-xs">
        {t("settings.restrictionDone")}
      </p>
    );
  return (
    <>
      {done === "off" ? (
        <p role="status" className="text-muted-foreground text-xs">
          {t("settings.restrictionOff")}
        </p>
      ) : null}
      <Button
        size="sm"
        variant="outline"
        className={cn(HIT, "self-start")}
        disabled={busy}
        onClick={() => void report()}
      >
        <Icons.ShieldAlert /> {t("settings.restriction")}
      </Button>
    </>
  );
};

/** Light, dark or follow the system (moved here from the panel header). */
const AppearanceSection = () => {
  const { t } = useT();
  const { data: theme, set: setTheme } = useStorage(StorageKey.THEME);
  return (
    <Section title={t("theme.title")}>
      <Segmented
        label={t("theme.title")}
        value={theme.mode}
        onChange={(mode) => setTheme({ ...theme, mode })}
        options={[
          [ThemeMode.SYSTEM, t("theme.system")],
          [ThemeMode.LIGHT, t("theme.light")],
          [ThemeMode.DARK, t("theme.dark")],
        ]}
      />
    </Section>
  );
};
