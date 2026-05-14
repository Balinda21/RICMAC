'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { Notification } from '@/lib/types';
import { TopBar } from '@/components/shared/TopBar';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/format';
import { Bell, BellOff, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';

export default function NotificationsPage() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data: notifications = [], isLoading } = useQuery<Notification[]>({
    queryKey: ['notifications'],
    queryFn: async () => { const { data } = await api.get('/notifications'); return data.data; },
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => { await api.put(`/notifications/${id}/read`); },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const markAllRead = useMutation({
    mutationFn: async () => { await api.put('/notifications/read-all'); },
    onSuccess: () => {
      toast.success('All marked as read');
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const isRead = (n: Notification) => Boolean(n.isRead ?? n.read);
  const unread = notifications.filter((n) => !isRead(n)).length;

  function openNotif(n: Notification) {
    if (!isRead(n)) markRead.mutate(n.id);
    if (n.link) router.push(n.link);
    else if (n.tripId) router.push(`/trips/${n.tripId}`);
  }

  return (
    <div className="flex flex-col h-full">
      <TopBar title="Notifications" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto">
        <PageHeader
          title="Notifications"
          subtitle={`${unread} unread`}
          actions={
            unread > 0 && (
              <Button variant="outline" size="sm" onClick={() => markAllRead.mutate()}>
                <CheckCheck className="mr-2 h-4 w-4" /> Mark all read
              </Button>
            )
          }
        />

        {isLoading ? (
          <div className="text-center text-muted-foreground py-16">Loading…</div>
        ) : notifications.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center py-16 text-muted-foreground">
              <BellOff className="w-12 h-12 mb-4 opacity-30" />
              <p>No notifications</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {notifications.map((n) => {
              const read = isRead(n);
              const target = n.link ?? (n.tripId ? `/trips/${n.tripId}` : null);
              return (
                <div
                  key={n.id}
                  className={cn(
                    'flex items-start gap-4 p-4 rounded-lg border bg-white dark:bg-gray-800 transition-colors',
                    !read && 'border-brand-200 bg-brand-50 dark:bg-brand-500/[0.12]',
                    target && 'hover:bg-gray-50 dark:hover:bg-white/[0.03] cursor-pointer',
                  )}
                  onClick={target ? () => openNotif(n) : undefined}
                  role={target ? 'button' : undefined}
                  tabIndex={target ? 0 : undefined}
                  onKeyDown={target ? (e) => { if (e.key === 'Enter') openNotif(n); } : undefined}
                >
                  <div className={cn('w-8 h-8 rounded-full flex items-center justify-center shrink-0', !read ? 'bg-brand-100' : 'bg-gray-100')}>
                    <Bell className={cn('w-4 h-4', !read ? 'text-brand-600 dark:text-brand-300' : 'text-gray-400')} />
                  </div>
                  <div className="flex-1 min-w-0">
                    {n.title && <p className={cn('text-sm', !read && 'font-semibold')}>{n.title}</p>}
                    <p className={cn('text-sm text-gray-600 dark:text-gray-300', !read && 'font-medium')}>{n.message}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <p className="text-xs text-muted-foreground">{formatDateTime(n.createdAt)}</p>
                      {target && <span className="text-xs text-brand-600 dark:text-brand-300 font-medium">View →</span>}
                    </div>
                  </div>
                  {!read && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => { e.stopPropagation(); markRead.mutate(n.id); }}
                      className="shrink-0"
                    >
                      <CheckCheck className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
