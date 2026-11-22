import { InboxTab } from "@/components/panel/inbox-tab";
import { SettingsTab } from "@/components/panel/settings-tab";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAutomation, useT } from "@/lib/hooks";
import { storage } from "@/lib/storage";

export const App = () => {
  const { t, locale, rtl } = useT();
  const automation = useAutomation();

  return (
    <div dir={rtl ? "rtl" : "ltr"} lang={locale} className="bg-background text-foreground min-h-screen">
      <header className="flex items-center justify-between px-4 pt-4">
        <div>
          <h1 className="text-primary text-base font-semibold tracking-tight">SWAY</h1>
          <p className="text-muted-foreground text-xs">{t("app.tagline")}</p>
        </div>
        <label className="flex items-center gap-2 text-xs">
          <span className={automation.paused ? "text-destructive" : "text-muted-foreground"}>
            {automation.paused ? t("app.paused") : t("app.active")}
          </span>
          <Switch
            checked={!automation.paused}
            onCheckedChange={(on) => void storage.setAutomation({ paused: !on })}
          />
        </label>
      </header>

      <Tabs defaultValue="inbox" className="gap-3 px-4 pt-3 pb-6">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="inbox">{t("inbox.title")}</TabsTrigger>
          <TabsTrigger value="settings">{t("settings.title")}</TabsTrigger>
        </TabsList>
        <TabsContent value="inbox">
          <InboxTab />
        </TabsContent>
        <TabsContent value="settings">
          <SettingsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};
