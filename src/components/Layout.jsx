import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import MobileBottomNav from './MobileBottomNav';

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f4f6fa] text-[#0f172a]">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="lg:pl-[256px] flex flex-col min-h-screen">
        <Navbar onOpenMobile={() => setMobileOpen(true)} />
        <main className="flex-1 px-4 pt-5 pb-24 sm:px-6 sm:pt-7 lg:px-10 lg:py-9">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>
        <MobileBottomNav onOpenMore={() => setMobileOpen(true)} />
      </div>
    </div>
  );
}