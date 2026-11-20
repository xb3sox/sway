import { useEffect, useState } from "react";

import { InboxTab } from "@/components/panel/inbox-tab";
import { SettingsTab } from "@/components/panel/settings-tab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toaster } from "@/components/ui/sonner";
import { useT } from "@/lib/hooks";
import { getLocale, isRtl } from "@/lib/i18n";

export const App = () => {
  const { t, locale, rtl } = useT();
  const [htmlLocale, setHtmlLocale] = useState<"en" | "ar">("en");

  useEffect(() => {
    void getLocale().then((current) => setHtmlLocale(current === "ar" ? "ar" : "en"));
  }, []);

  useEffect(() => {
    setHtmlLocale(locale);
  }, [locale]);

  return (
    <div
      dir={isRtl(htmlLocale) ? "rtl" : "ltr"}
      lang={htmlLocale}
      className="flex min-h-[600px] flex-col"
    >
      <Toaster position="bottom-center" />
      <header className="px-4 pt-4">
        <p className="text-primary text-sm font-semibold tracking-tight">SWAY</p>
        <p className="text-muted-foreground text-[10px]">{t("app.tagline")}</p>
      </header>

      <Tabs defaultValue="inbox" className="mt-2 flex flex-1 flex-col gap-3 px-4 pb-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="inbox">{t("inbox.title")}</TabsTrigger>
          <TabsTrigger value="settings">{t("settings.title")}</TabsTrigger>
        </TabsList>

        <TabsContent value="inbox" className="mt-0">
          <InboxTab />
        </TabsContent>
        <TabsContent value="settings" className="mt-0">
          <SettingsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};
