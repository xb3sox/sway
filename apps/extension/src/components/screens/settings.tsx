import { RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";

import {
  Card,
  ConfirmInline,
  ModePicker,
  ScreenHeader,
  Section,
  Segmented,
} from "@/components/panel/kit";
import {
  Boundaries,
  IntentPicker,
  StylePicker,
} from "@/components/panel/prefs";
import {
  AiSetup,
  GoalPicker,
  openTinderProfile,
} from "@/components/panel/shared";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAutomation, useProfile, useSettings, useT } from "@/lib/hooks";
import { storage } from "@/lib/storage";

import type { Actions, Level } from "@/lib/storage";

const ACTION_ROWS: Array<[keyof Actions, Level[]]> = [
  ["swipe", ["auto", "off"]],
  ["chat", ["auto", "ask", "off"]],
  ["followUp", ["auto", "ask", "off"]],
  ["askOut", ["auto", "ask", "off"]],
];

/** Everything adjustable, in the order people look for it. */
export const SettingsScreen = () => {
  const { t } = useT();
  const settings = useSettings();
  const { paused } = useAutomation();
  const profile = useProfile();
  const [wipe, setWipe] = useState(false);

  const setAction = (key: keyof Actions, level: Level) =>
    void storage.setSettings({
      actions: { ...settings.actions, [key]: level },
    });

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader title={t("settings.title")} />

      <Section title={t("settings.automation")}>
        <ModePicker />
        <Card className="flex flex-col gap-3">
          <span className="text-muted-foreground text-xs">
            {t("settings.actionsDesc")}
          </span>
          {ACTION_ROWS.map(([key, levels]) => (
            <div key={key} className="flex items-center justify-between gap-3">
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
        </Card>
      </Section>

      <Section title={t("settings.safety")}>
        <Card className="flex flex-col gap-3">
          <label className="flex min-h-10 items-center justify-between gap-3">
            <span className="flex flex-col">
              <span className="text-sm font-medium">{t("settings.stop")}</span>
              <span className="text-muted-foreground text-xs">
                {t("settings.stopDesc")}
              </span>
            </span>
            <Switch
              checked={paused}
              onCheckedChange={(on) =>
                void storage.setAutomation({ paused: on })
              }
            />
          </label>
          <span className="text-muted-foreground flex items-start gap-2 text-xs">
            <ShieldCheck className="text-success size-4 shrink-0" />{" "}
            {t("settings.shield")}
          </span>
        </Card>
      </Section>

      <Section title={t("settings.preferences")}>
        <IntentPicker />
        <GoalPicker />
        <span className="text-muted-foreground text-xs">
          {t("prefs.boundaries")}
        </span>
        <Boundaries />
      </Section>

      <Section title={t("style.title")}>
        <StylePicker />
        <Card>
          <label className="flex min-h-10 items-center justify-between gap-3">
            <span className="flex flex-col">
              <span className="text-sm font-medium">{t("style.photos")}</span>
              <span className="text-muted-foreground text-xs">
                {t("style.photosDesc")}
              </span>
            </span>
            <Switch
              checked={settings.usePhotos}
              onCheckedChange={(usePhotos) =>
                void storage.setSettings({ usePhotos })
              }
            />
          </label>
        </Card>
      </Section>

      <Section
        title={t("settings.profile")}
        action={
          <Button size="sm" variant="ghost" onClick={openTinderProfile}>
            <RefreshCw /> {t("settings.reimport")}
          </Button>
        }
      >
        <Card className="text-sm">
          {profile
            ? `${profile.name}${profile.lookingFor ? ` · ${profile.lookingFor}` : ""}`
            : t("settings.noProfile")}
        </Card>
      </Section>

      <Section title={t("settings.ai")}>
        <Card>
          <AiSetup />
        </Card>
      </Section>

      <Section title={t("settings.language")}>
        <Segmented
          label={t("settings.language")}
          value={settings.locale}
          onChange={(l) => void storage.setSettings({ locale: l })}
          options={[
            ["en", "English"],
            ["ar", "العربية"],
          ]}
        />
      </Section>

      <Section title={t("settings.privacy")}>
        <span className="text-muted-foreground text-xs">
          {t("settings.privacyDesc")}
        </span>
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
            <Trash2 /> {t("settings.wipe")}
          </Button>
        )}
      </Section>
    </div>
  );
};
