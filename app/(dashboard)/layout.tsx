'use client';

import { AuthGuard } from '@/components/shared/AuthGuard';
import { Sidebar } from '@/components/shared/Sidebar';
import { SidebarProvider, useSidebar } from '@/contexts/SidebarContext';

function MobileBackdrop() {
  const { mobileOpen, setMobileOpen } = useSidebar();
  if (!mobileOpen) return null;
  return (
    <div
      onClick={() => setMobileOpen(false)}
      className="fixed inset-0 z-30 bg-gray-900/50 backdrop-blur-sm lg:hidden"
      aria-hidden="true"
    />
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <SidebarProvider>
        <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-gray-900">
          <Sidebar />
          <MobileBackdrop />
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            <main className="flex-1 overflow-y-auto">
              {children}
            </main>
          </div>
        </div>
      </SidebarProvider>
    </AuthGuard>
  );
}
