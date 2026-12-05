import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../src/app/globals.css";
import AppLayout from "../src/app/(app)/layout";
import BoardPage from "../src/app/(app)/board/page";
import TotalsPage from "../src/app/(app)/reports/totals/page";
import ReportsLayout from "../src/app/(app)/reports/layout";
import TeamPage from "../src/app/(app)/reports/team/page";
import CapacityPage from "../src/app/(app)/reports/capacity/page";
import PayPage from "../src/app/(app)/reports/pay/page";
import DeskPage from "../src/app/(app)/desk/page";
import MyDayPage from "../src/app/(app)/me/page";
import ShopsPage from "../src/app/(app)/shops/page";
import SettingsLayout from "../src/app/(app)/settings/layout";
import CodesPage from "../src/app/(app)/settings/codes/page";
import StaffPage from "../src/app/(app)/settings/staff/page";
import ShopSettingsPage from "../src/app/(app)/settings/shop/page";
import LoginPage from "../src/app/login/page";
import { useRoute } from "./shims/router-store";
import { resetDemo } from "./fake-supabase";
import { themeBootScript } from "../src/lib/theme";

new Function(themeBootScript)();

// The artifact viewer blocks confirm(); in the demo, treat it as "yes".
window.confirm = () => true;

function Banner() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-100 px-3 py-1.5 text-center text-sm text-amber-900">
      <span>Demo with made-up sample pets. Changes stay in this browser only.</span>
      <button
        className="underline"
        onClick={() => {
          resetDemo();
          location.reload();
        }}
      >
        Reset sample data
      </button>
    </div>
  );
}

function App() {
  const { path } = useRoute();
  if (path === "/login") return <LoginPage />;
  let page = <BoardPage />;
  if (path === "/desk") page = <DeskPage />;
  if (path === "/me") page = <MyDayPage />;
  if (path === "/shops") page = <ShopsPage />;
  if (path.startsWith("/reports")) {
    const inner =
      path === "/reports/team" ? <TeamPage /> : path === "/reports/capacity" ? <CapacityPage /> : path === "/reports/pay" ? <PayPage /> : <TotalsPage />;
    page = <ReportsLayout>{inner}</ReportsLayout>;
  }
  if (path.startsWith("/settings")) {
    const inner = path === "/settings/staff" ? <StaffPage /> : path === "/settings/shop" ? <ShopSettingsPage /> : <CodesPage />;
    page = <SettingsLayout>{inner}</SettingsLayout>;
  }
  return <AppLayout>{page}</AppLayout>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Banner />
    <App />
  </StrictMode>,
);
