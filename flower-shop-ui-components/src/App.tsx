import { Ticket } from "lucide-react";
import { ShopProvider, useShop } from "@/store/shop";
import AnnouncementTicker from "@/components/AnnouncementTicker";
import AnnouncementBoard from "@/components/AnnouncementBoard";
import CouponCenter from "@/components/CouponCenter";
import FlowerGrid from "@/components/FlowerGrid";
import MyCouponsDrawer from "@/components/MyCouponsDrawer";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import Story from "@/components/Story";
import Footer from "@/components/Footer";

/** 移动端悬浮卡包入口 */
function FloatingWallet() {
  const { claimedCoupons, setDrawerOpen } = useShop();
  return (
    <button
      onClick={() => setDrawerOpen(true)}
      className="fixed bottom-6 right-5 z-[70] flex items-center gap-2 rounded-full bg-plum-800/95 px-4 py-3.5 text-xs font-semibold text-white shadow-soft backdrop-blur transition hover:bg-plum-900 sm:hidden"
    >
      <Ticket className="h-4 w-4 text-gold-400" />
      卡包 {claimedCoupons.length}
    </button>
  );
}

function SectionDivider({ text }: { text: string }) {
  return (
    <div className="mb-6 flex items-center gap-4">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-blush-200" />
      <span className="text-[11px] font-medium tracking-[0.3em] text-blush-400">{text}</span>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-blush-200" />
    </div>
  );
}

export default function App() {
  return (
    <ShopProvider>
      <div className="min-h-screen overflow-x-clip bg-cream">
        <AnnouncementTicker />
        <Header />
        <main>
          <Hero />

          {/* 公告栏 */}
          <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pb-20">
            <SectionDivider text="STORE NEWS · 店铺动态" />
            <AnnouncementBoard />
          </div>

          {/* 领券中心 */}
          <CouponCenter />

          {/* 本期花单 */}
          <FlowerGrid />

          <Story />
        </main>
        <Footer />
        <MyCouponsDrawer />
        <FloatingWallet />
      </div>
    </ShopProvider>
  );
}
