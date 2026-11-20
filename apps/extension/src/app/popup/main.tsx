import { Layout, render } from "~/modules/common/layout/layout";
import { SwayPopup } from "~/modules/sway/sway-app";

const Popup = () => {
  return (
    <Layout bare header className="w-[min(23rem,100vw)] px-4 py-3">
      <SwayPopup />
    </Layout>
  );
};

render("root", <Popup />);
