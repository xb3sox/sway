import { Card, Pill, SettingRow } from "~/modules/yovlo/components/panel/kit";
import { summarizeData } from "~/modules/yovlo/lib/data-summary";
import {
  useActivity,
  useConversations,
  useProfile,
  useSettings,
  useT,
  useTaste,
} from "~/modules/yovlo/lib/hooks";

/** What YOVLO holds and where it lives. Counts only: never names, chats or keys. */
export const YourData = ({ signedIn }: { signedIn: boolean }) => {
  const { t, locale } = useT();
  const settings = useSettings();
  const conversations = useConversations();
  const activity = useActivity();
  const profile = useProfile();
  const taste = useTaste();
  // Settings record which providers have a key saved (`keySet`); the keys stay in IndexedDB.
  const keyCount = Object.values(settings.providers).filter(
    (config) => config?.keySet || config?.key,
  ).length;

  const rows = summarizeData({
    conversations,
    activity,
    profile,
    taste,
    keyCount,
    cloudSync: settings.cloudSync,
    signedIn,
  });

  return (
    <Card className="flex flex-col gap-3">
      <span className="text-sm font-medium">{t("settings.data.title")}</span>
      {rows.map((row) => (
        <SettingRow
          key={row.kind}
          label={t(`settings.data.${row.kind}`)}
          desc={t(`settings.data.${row.place}`)}
        >
          <Pill tone={row.count > 0 ? "primary" : "muted"}>
            {row.count > 0
              ? row.count.toLocaleString(locale)
              : t("settings.data.none")}
          </Pill>
        </SettingRow>
      ))}
    </Card>
  );
};
