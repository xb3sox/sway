import { getMetadata } from "~/lib/metadata";
import { DiscoverScreen } from "~/modules/sway/discover/discover-screen";

export const generateMetadata = getMetadata({
  title: "sway:nav.discover",
  description: "sway:discover.subtitle",
});

export default function DiscoverPage() {
  return <DiscoverScreen />;
}
