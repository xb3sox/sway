import { getMetadata } from "~/lib/metadata";
import { TodayScreen } from "~/modules/sway/today/today-screen";

export const generateMetadata = getMetadata({
  title: "sway:nav.today",
  description: "sway:today.subtitle",
});

export default function TodayPage() {
  return <TodayScreen />;
}
