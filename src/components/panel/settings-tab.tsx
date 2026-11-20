import { Heart, ShieldOff, Zap } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAutoSwipe, useSettings, useT } from "@/lib/hooks";
import { storage } from "@/lib/storage";

import type { Settings } from "@/lib/storage";

const patch = (value: Partial<Settings>) => void storage.setSettings(value);

export const SettingsTab = () => {
  const { t } = useT();
  const settings = useSettings();
  const autoSwipe = useAutoSwipe();

  const saveAiPermissions = async () => {
    // Cloud AI endpoints need an explicit grant — the save click is the
    // user gesture that requests it.
    if (settings.aiProvider === "openai" || settings.openaiKey) {
      try {
        await chrome.permissions.request({
          origins: [`${settings.openaiBaseUrl}/*`],
        });
      } catch {
        // User declined — the request will simply fail at call time.
      }
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <Zap className="size-3.5" /> {t("settings.ai")}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          <Select
            value={settings.aiProvider}
            onValueChange={(v) => patch({ aiProvider: v as Settings["aiProvider"] })}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">{t("settings.ai.auto")}</SelectItem>
              <SelectItem value="builtin">{t("settings.ai.builtin")}</SelectItem>
              <SelectItem value="ollama">{t("settings.ai.ollama")}</SelectItem>
              <SelectItem value="openai">{t("settings.ai.openai")}</SelectItem>
            </SelectContent>
          </Select>

          {settings.aiProvider === "openai" || settings.openaiKey ? (
            <div className="flex flex-col gap-2">
              <Label className="text-[10px]">{t("settings.openaiBaseUrl")}</Label>
              <Input
                value={settings.openaiBaseUrl}
                onChange={(e) => patch({ openaiBaseUrl: e.target.value })}
              />
              <Label className="text-[10px]">{t("settings.openaiKey")}</Label>
              <Input
                type="password"
                value={settings.openaiKey}
                onChange={(e) => patch({ openaiKey: e.target.value })}
              />
              <Label className="text-[10px]">{t("settings.openaiModel")}</Label>
              <Input
                value={settings.openaiModel}
                onChange={(e) => patch({ openaiModel: e.target.value })}
              />
              <Button size="sm" variant="outline" onClick={() => void saveAiPermissions()}>
                {t("settings.ai.openai")} — allow
              </Button>
            </div>
          ) : null}

          {settings.aiProvider === "ollama" ? (
            <div className="flex flex-col gap-2">
              <Label className="text-[10px]">{t("settings.ollamaUrl")}</Label>
              <Input
                value={settings.ollamaUrl}
                onChange={(e) => patch({ ollamaUrl: e.target.value })}
              />
              <Label className="text-[10px]">{t("settings.ollamaModel")}</Label>
              <Input
                value={settings.ollamaModel}
                onChange={(e) => patch({ ollamaModel: e.target.value })}
              />
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <Heart className="size-3.5" /> {t("settings.voice")}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2">
          <VoiceSelect
            label={t("settings.voice.tone")}
            value={settings.voice.tone}
            keys={["warm", "playful", "direct", "thoughtful"]}
            prefix="voice.tone"
            onChange={(v) => patch({ voice: { ...settings.voice, tone: v as never } })}
          />
          <VoiceSelect
            label={t("settings.voice.formality")}
            value={settings.voice.formality}
            keys={["casual", "balanced", "polished"]}
            prefix="voice.formality"
            onChange={(v) => patch({ voice: { ...settings.voice, formality: v as never } })}
          />
          <VoiceSelect
            label={t("settings.voice.humor")}
            value={settings.voice.humor}
            keys={["light", "dry", "goofy"]}
            prefix="voice.humor"
            onChange={(v) => patch({ voice: { ...settings.voice, humor: v as never } })}
          />
          <VoiceSelect
            label={t("settings.voice.emoji")}
            value={settings.voice.emoji}
            keys={["never", "occasional", "often"]}
            prefix="voice.emoji"
            onChange={(v) => patch({ voice: { ...settings.voice, emoji: v as never } })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <ShieldOff className="size-3.5" /> {t("settings.boundaries")}
          </CardTitle>
          <CardDescription>{t("settings.boundariesPlaceholder")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            rows={3}
            value={settings.boundaries.join("\n")}
            onChange={(e) =>
              patch({
                boundaries: e.target.value
                  .split("\n")
                  .map((line) => line.trim())
                  .filter(Boolean),
              })
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <Zap className="size-3.5" /> {t("settings.autoSwipeStatus")}
          </CardTitle>
          <CardDescription>{t("settings.autoSwipeDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between text-sm">
          <span>{t("settings.autoSwipe")}</span>
          <Switch
            checked={autoSwipe.enabled}
            onCheckedChange={(checked) =>
              void storage.setAutoSwipe({ enabled: checked })
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{t("settings.autoSend")}</CardTitle>
          <CardDescription>{t("settings.autoSendDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between text-sm">
          <span>{t("settings.autoSend")}</span>
          <Switch
            checked={settings.autoSend}
            onCheckedChange={(checked) => patch({ autoSend: checked })}
          />
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{t("settings.language")}</span>
        <Select
          value={settings.locale}
          onValueChange={(v) => patch({ locale: v as Settings["locale"] })}
        >
          <SelectTrigger className="h-7 w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="en">English</SelectItem>
            <SelectItem value="ar">العربية</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

const VoiceSelect = ({
  label,
  value,
  keys,
  prefix,
  onChange,
}: {
  label: string;
  value: string;
  keys: string[];
  prefix: string;
  onChange: (value: string) => void;
}) => {
  const { t } = useT();

  return (
    <div>
      <Label className="text-[10px]">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {keys.map((key) => (
            <SelectItem key={key} value={key}>
              {t(`${prefix}.${key}` as never)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
