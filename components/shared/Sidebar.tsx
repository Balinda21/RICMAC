'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, Truck, Users, UserCheck, Package, MapPin,
  FileText, BarChart3, Fuel, Bell, LogOut,
  Receipt, Building2, PanelLeftClose, ChevronRight,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { useUserProfile } from '@/lib/useUserProfile';
import { useSidebar } from '@/contexts/SidebarContext';

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  roles?: ('ADMIN' | 'PARTNER' | 'DRIVER' | 'CLIENT')[];
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Operations',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'PARTNER', 'DRIVER'] },
      { href: '/trips', label: 'Trips', icon: Package, roles: ['ADMIN', 'PARTNER', 'DRIVER'] },
      { href: '/locations', label: 'Locations', icon: MapPin, roles: ['ADMIN', 'PARTNER', 'DRIVER'] },
      { href: '/fueling', label: 'Fueling', icon: Fuel, roles: ['ADMIN'] },
      { href: '/fuel-requests', label: 'Fuel Requests', icon: Fuel, roles: ['ADMIN', 'PARTNER'] },
      { href: '/transport-requests', label: 'Transport Requests', icon: Truck, roles: ['ADMIN'] },
    ],
  },
  {
    label: 'Fleet',
    items: [
      { href: '/trucks', label: 'Trucks', icon: Truck, roles: ['ADMIN', 'PARTNER'] },
      { href: '/drivers', label: 'Drivers', icon: UserCheck, roles: ['ADMIN', 'PARTNER'] },
    ],
  },
  {
    label: 'Business',
    items: [
      { href: '/partners', label: 'Partners', icon: Building2, roles: ['ADMIN'] },
      { href: '/clients', label: 'Clients', icon: Users, roles: ['ADMIN'] },
      { href: '/invoices', label: 'Invoices', icon: Receipt, roles: ['ADMIN', 'PARTNER'] },
      { href: '/reports', label: 'Reports', icon: BarChart3, roles: ['ADMIN', 'PARTNER'] },
    ],
  },
  {
    label: 'Account',
    items: [
      { href: '/documents', label: 'Documents', icon: FileText, roles: ['ADMIN', 'PARTNER'] },
      { href: '/notifications', label: 'Notifications', icon: Bell, roles: ['ADMIN', 'PARTNER', 'DRIVER'] },
    ],
  },
  // CLIENT-only portal
  {
    label: 'My Shipments',
    items: [
      { href: '/transport-requests', label: 'Request Transport', icon: Truck, roles: ['CLIENT'] },
      { href: '/notifications', label: 'Notifications', icon: Bell, roles: ['CLIENT'] },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const profile = useUserProfile(user?.id);
  const { mobileOpen, setMobileOpen } = useSidebar();

  const role = user?.role as 'ADMIN' | 'PARTNER' | 'DRIVER' | 'CLIENT' | undefined;
  // On mobile force full content visible when drawer open
  const showFull = mobileOpen || !collapsed || isHovered;
  const displayName = profile.displayName?.trim() || user?.email || '';

  // Close mobile drawer on route change
  useEffect(() => { setMobileOpen(false); }, [pathname, setMobileOpen]);

  async function handleLogout() {
    await logout();
    toast.success('Logged out');
    router.push('/login');
  }

  return (
    <aside
      onMouseEnter={() => collapsed && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        'flex flex-col h-full shrink-0 select-none overflow-hidden transition-all duration-300 ease-in-out',
        'bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-white/[0.06]',
        // Mobile: off-canvas fixed drawer
        'fixed inset-y-0 left-0 z-40 lg:static lg:translate-x-0',
        mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        showFull ? 'w-[290px]' : 'w-[90px]',
      )}
    >
      {/* Logo */}
      <div
        className={cn(
          'flex items-center h-[68px] shrink-0 border-b border-gray-200 dark:border-white/[0.06]',
          showFull ? 'px-4 gap-2' : 'justify-center px-0',
        )}
      >
        <Link href="/dashboard" className={cn('flex items-center', showFull ? 'flex-1 min-w-0' : '')}>
          <Image
            src="/ricmac-logo.png"
            alt="RICMAC Fuel Transport"
            width={showFull ? 200 : 44}
            height={showFull ? 52 : 44}
            priority
            className={cn('object-contain', showFull ? 'h-12 w-auto max-w-full' : 'h-10 w-10')}
          />
        </Link>
        {showFull && !collapsed && (
          <button
            onClick={() => setCollapsed(true)}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/[0.05] transition-colors shrink-0"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
        {NAV_GROUPS.map((group) => {
          const visible = group.items.filter(
            (item) => !item.roles || (role && item.roles.includes(role)),
          );
          if (!visible.length) return null;

          return (
            <div key={group.label}>
              {showFull ? (
                <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-gray-400 px-3 mb-2 select-none">
                  {group.label}
                </p>
              ) : (
                <div className="border-t border-gray-200 dark:border-white/[0.06] mb-2 mt-1 mx-1" />
              )}

              <div className="space-y-0.5">
                {visible.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href ||
                    (item.href !== '/dashboard' && pathname.startsWith(item.href + '/'));

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={!showFull ? item.label : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-lg text-[15px] transition-all duration-150',
                        showFull ? 'px-3 py-2.5' : 'justify-center px-0 py-2.5',
                        active
                          ? 'bg-brand-50 dark:bg-brand-500/[0.12] text-brand-700 dark:text-brand-300 font-semibold dark:bg-brand-500/[0.12] dark:text-brand-300'
                          : 'text-gray-600 dark:text-gray-300 font-medium hover:bg-gray-50 dark:hover:bg-white/[0.05] hover:text-gray-900 dark:hover:text-white',
                      )}
                    >
                      <Icon
                        className={cn(
                          'shrink-0 transition-colors',
                          active ? 'text-brand-500 dark:text-brand-300' : 'text-gray-500 dark:text-gray-400',
                          showFull ? 'w-[18px] h-[18px]' : 'w-5 h-5',
                        )}
                      />
                      {showFull && (
                        <>
                          <span className="truncate">{item.label}</span>
                          {active && (
                            <span className="ml-auto w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0" />
                          )}
                        </>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-gray-200 dark:border-white/[0.06] p-3 space-y-1">
        {/* User row */}
        {showFull && user && (
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-white/[0.03] mb-2">
            <div className="w-8 h-8 rounded-lg overflow-hidden bg-brand-500 flex items-center justify-center text-white font-bold text-sm shrink-0">
              {profile.avatarDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatarDataUrl} alt="avatar" className="w-full h-full object-cover" />
              ) : (
                user.email[0].toUpperCase()
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-semibold text-gray-800 dark:text-gray-100 truncate">{displayName}</p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">{user.role}</p>
            </div>
          </div>
        )}

        {/* Logout */}
        <button
          onClick={handleLogout}
          title={!showFull ? 'Logout' : undefined}
          className={cn(
            'flex items-center gap-3 w-full rounded-lg text-[15px] font-medium text-gray-600 dark:text-gray-300 hover:text-error-600 hover:bg-error-50 dark:hover:bg-error-500/[0.12] transition-colors',
            showFull ? 'px-3 py-2.5' : 'justify-center py-2.5 px-0',
          )}
        >
          <LogOut className={cn('shrink-0', showFull ? 'w-[18px] h-[18px]' : 'w-5 h-5')} />
          {showFull && <span>Log out</span>}
        </button>

        {/* Expand (collapsed only, no hover) */}
        {collapsed && !isHovered && (
          <button
            onClick={() => setCollapsed(false)}
            className="flex items-center justify-center w-full rounded-xl py-2.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/[0.05] transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
  );
}
