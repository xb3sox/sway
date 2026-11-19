import { getMetadata } from "~/lib/metadata";
import { DatesScreen } from "~/modules/sway/dates/dates-screen";

export const generateMetadata = getMetadata({
  title: "sway:nav.dates",
  description: "sway:dates.subtitle",
});

export default function DatesPage() {
  return <DatesScreen />;
}
