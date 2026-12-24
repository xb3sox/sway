import { appConfig } from "~/config/app";
import { StoreButtons } from "~/modules/marketing/install/store-buttons";
import { YovloInstallAction } from "~/modules/yovlo/empty";

/** The page's one main button: the stores once YOVLO is out, else the waitlist. */
export const HomeAction = () => (
  <div className="w-full sm:w-auto [&_a]:min-h-14 [&_a]:w-full [&_a]:px-7 [&_a]:text-[17px] [&_a]:font-bold sm:[&_a]:w-auto">
    {appConfig.stores.length > 0 ? (
      <StoreButtons links={appConfig.stores} />
    ) : (
      <YovloInstallAction primary />
    )}
  </div>
);
