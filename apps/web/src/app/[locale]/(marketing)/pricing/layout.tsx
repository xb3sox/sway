import { NoScript } from "~/modules/common/no-script";

/** Outside `loading.tsx`, whose skeleton is all that shows without JavaScript. */
export default function PricingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <NoScript />
      {children}
    </>
  );
}
