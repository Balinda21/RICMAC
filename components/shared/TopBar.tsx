'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useSocket } from '@/contexts/SocketContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useUserProfile } from '@/lib/useUserProfile';
import { Bell, Moon, Sun, X, ChevronDown, User as UserIcon, Settings, LifeBuoy, LogOut, Menu } from 'lucide-react';
import { useSidebar } from '@/contexts/SidebarContext';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { cn } from '@/lib/utils';
import { EditProfileDialog } from './EditProfileDialog';
import { toast } from 'sonner';

interface Notification {
  id: string;
  title: string;
  message: string;
  type?: string;
  isRead: boolean;
  link?: string | null;
  createdAt: string;
}

function timeAgo(iso: string): string {
  const d = new Date(iso).getTime();
  const diff = Math.max(0, Date.now() - d);
  const m = Math.floor(diff / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  const days = Math.floor(h / 24);
  return `${days}d ago`;
}

export function TopBar({ title }: { title?: string }) {
  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const { theme, toggle } = useTheme();
  const { toggleMobile } = useSidebar();
  const profile = useUserProfile(user?.id);
  const router = useRouter();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  const displayName = profile.displayName?.trim() || user?.email?.split('@')[0] || 'User';
  const avatar = profile.avatarDataUrl;

  async function handleLogout() {
    setUserOpen(false);
    await logout();
    toast.success('Logged out');
    router.push('/login');
  }

  const { data: notifs } = useQuery({
    queryKey: ['notifications-unread'],
    queryFn: async () => {
      const { data } = await api.get('/notifications');
      return data.data as Notification[];
    },
    refetchInterval: 30_000,
  });

  useEffect(() => {
    if (!socket) return;
    const onNew = () => qc.invalidateQueries({ queryKey: ['notifications-unread'] });
    socket.on('notification:new', onNew);
    socket.on('truck:pending_approval', onNew);
    return () => {
      socket.off('notification:new', onNew);
      socket.off('truck:pending_approval', onNew);
    };
  }, [socket, qc]);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    }
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, [open]);

  useEffect(() => {
    if (!userOpen) return;
    function onClick(e: MouseEvent) {
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserOpen(false);
    }
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, [userOpen]);

  const unread = notifs?.filter((n) => !n.isRead) ?? [];
  const recent = (notifs ?? []).slice(0, 8);

  async function handleNotifClick(n: Notification) {
    setOpen(false);
    if (!n.isRead) {
      try {
        await api.put(`/notifications/${n.id}/read`);
        qc.invalidateQueries({ queryKey: ['notifications-unread'] });
        qc.invalidateQueries({ queryKey: ['notifications'] });
      } catch {
        // ignore — still navigate
      }
    }
    if (n.link) router.push(n.link);
  }

  return (
    <header className="h-[68px] shrink-0 flex items-center justify-between px-4 sm:px-6 bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl border-b border-gray-200 dark:border-white/[0.06] sticky top-0 z-20">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={toggleMobile}
          className="lg:hidden w-10 h-10 flex items-center justify-center rounded-full border border-gray-200 dark:border-white/[0.08] text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/[0.05] transition-colors shrink-0"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        {title && (
          <h2 className="text-base font-bold text-gray-800 dark:text-gray-100 tracking-tight truncate">{title}</h2>
        )}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Theme toggle */}
        <button
          onClick={toggle}
          aria-label="Toggle theme"
          className="w-10 h-10 flex items-center justify-center rounded-full border border-gray-200 dark:border-white/[0.08] text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/[0.05] transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>

        {/* Notification bell */}
        <div className="relative" ref={panelRef}>
          <button
            onClick={() => setOpen((v) => !v)}
            className="relative w-10 h-10 flex items-center justify-center rounded-full border border-gray-200 dark:border-white/[0.08] text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/[0.05] transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5" />
            {unread.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-error-500 text-white text-[10px] font-bold leading-none ring-2 ring-white dark:ring-gray-900">
                {unread.length > 99 ? '99+' : unread.length}
              </span>
            )}
          </button>

          {open && (
            <div className="fixed sm:absolute left-2 right-2 top-[72px] sm:left-auto sm:right-0 sm:top-auto sm:mt-3 sm:w-[380px] max-w-[calc(100vw-1rem)] rounded-2xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-gray-800 shadow-theme-lg overflow-hidden z-30">
              <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 dark:border-white/[0.06]">
                <p className="text-base font-semibold text-gray-800 dark:text-gray-100">Notification</p>
                <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-[60vh] sm:max-h-[380px] overflow-y-auto">
                {recent.length === 0 ? (
                  <div className="px-5 py-10 text-center text-sm text-gray-400">No notifications</div>
                ) : (
                  recent.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleNotifClick(n)}
                      className={cn(
                        'w-full text-left flex gap-3 px-5 py-3 border-b border-gray-100 dark:border-white/[0.04] hover:bg-gray-50 dark:hover:bg-white/[0.03] transition-colors',
                        !n.isRead && 'bg-brand-25 dark:bg-brand-500/[0.04]',
                        n.link && 'cursor-pointer',
                      )}
                    >
                      <div className="relative w-9 h-9 rounded-full bg-brand-100 dark:bg-brand-500/[0.18] text-brand-600 dark:text-brand-300 flex items-center justify-center font-bold text-sm shrink-0">
                        {n.title?.[0]?.toUpperCase() ?? '!'}
                        {!n.isRead && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-success-500 ring-2 ring-white dark:ring-gray-800" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-gray-700 dark:text-gray-200">
                          <span className="font-semibold text-gray-900 dark:text-white">{n.title}</span>
                          {' '}{n.message}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-xs text-gray-400 dark:text-gray-500">
                          {n.type && <span>{n.type}</span>}
                          {n.type && <span>·</span>}
                          <span>{timeAgo(n.createdAt)}</span>
                          {n.link && (
                            <>
                              <span>·</span>
                              <span className="text-brand-600 dark:text-brand-300 font-medium">View →</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
              <Link
                href="/notifications"
                onClick={() => setOpen(false)}
                className="block text-center text-sm font-medium text-gray-700 dark:text-gray-200 py-3 border-t border-gray-100 dark:border-white/[0.06] hover:bg-gray-50 dark:hover:bg-white/[0.03] transition-colors"
              >
                View All Notification
              </Link>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="w-px h-6 bg-gray-200 dark:bg-white/[0.08] mx-1" />

        {/* User dropdown */}
        <div className="relative" ref={userRef}>
          <button
            onClick={() => setUserOpen((v) => !v)}
            className={cn(
              'flex items-center gap-2.5 pl-1 pr-3 py-1 rounded-full border transition-colors',
              userOpen
                ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/[0.08]'
                : 'border-transparent hover:bg-gray-100 dark:hover:bg-white/[0.05]',
            )}
            aria-label="User menu"
          >
            <div className="w-9 h-9 rounded-full overflow-hidden bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white font-bold text-sm shadow-theme-sm">
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatar} alt="avatar" className="w-full h-full object-cover" />
              ) : (
                user?.email?.[0]?.toUpperCase() ?? 'U'
              )}
            </div>
            <span className="hidden sm:block text-sm font-semibold text-gray-800 dark:text-gray-100 max-w-[140px] truncate">
              {displayName}
            </span>
            <ChevronDown
              className={cn(
                'w-4 h-4 text-gray-500 dark:text-gray-400 transition-transform hidden sm:block',
                userOpen && 'rotate-180',
              )}
            />
          </button>

          {userOpen && (
            <div className="absolute right-0 mt-3 w-[calc(100vw-1rem)] max-w-[260px] sm:w-[260px] rounded-2xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-gray-800 shadow-theme-lg overflow-hidden z-30">
              <div className="px-5 py-4 border-b border-gray-100 dark:border-white/[0.06]">
                <p className="text-base font-semibold text-gray-800 dark:text-white truncate">{displayName}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">{user?.email}</p>
              </div>
              <div className="py-2">
                <button
                  onClick={() => { setUserOpen(false); setEditOpen(true); }}
                  className="w-full flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/[0.05] transition-colors"
                >
                  <UserIcon className="w-[18px] h-[18px] text-gray-500 dark:text-gray-400" />
                  Edit profile
                </button>
                <Link
                  href="/notifications"
                  onClick={() => setUserOpen(false)}
                  className="flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/[0.05] transition-colors"
                >
                  <Settings className="w-[18px] h-[18px] text-gray-500 dark:text-gray-400" />
                  Account settings
                </Link>
                <a
                  href="mailto:support@ricmac.rw"
                  onClick={() => setUserOpen(false)}
                  className="flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/[0.05] transition-colors"
                >
                  <LifeBuoy className="w-[18px] h-[18px] text-gray-500 dark:text-gray-400" />
                  Support
                </a>
              </div>
              <div className="border-t border-gray-100 dark:border-white/[0.06] py-2">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-5 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/[0.05] hover:text-error-600 transition-colors"
                >
                  <LogOut className="w-[18px] h-[18px] text-gray-500 dark:text-gray-400" />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <EditProfileDialog open={editOpen} onOpenChange={setEditOpen} />
    </header>
  );
}
