import React, { useEffect, useState, useCallback } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import api from '../api/axiosConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import EmptyState from '../components/EmptyState';
import SkeletonRows from '../components/SkeletonRows';
import { formatRelativeTime, extractErrorMessage } from '../utils/format';

export default function NotificationsPage() {
  const { refreshUnread } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/notifications/my-alerts');
      setItems(res.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    try {
      await api.put(`/api/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      refreshUnread();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not mark notification read.'));
    }
  };

  const markAllRead = async () => {
    try {
      await api.put('/api/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      refreshUnread();
      toast.success('All notifications marked read.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update notifications.'));
    }
  };

  const unreadCount = items.filter((n) => !n.read).length;

  return (
    <div className="max-w-3xl space-y-6 animate-view">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Notifications</h1>
          <p className="text-sm text-[#475569] mt-1">
            {unreadCount > 0 ? `${unreadCount} unread updates` : 'You are all caught up.'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#e2e8f0] bg-white hover:border-[#2563eb] text-xs font-medium text-[#0f172a] rounded-lg whitespace-nowrap shrink-0"
          >
            <CheckCheck size={14} />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {loading ? (
        <SkeletonRows rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="Appointment updates, prescription alerts, and consent requests will appear here."
        />
      ) : (
        <div className="bg-white border border-[#e2e8f0] rounded-xl divide-y divide-[#eef2f6]">
          {items.map((n) => (
            <div
              key={n.id}
              className={`px-5 py-4 flex items-start justify-between gap-4 ${
                n.read ? 'bg-white' : 'bg-[#eff6ff]/35'
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className={`text-sm ${n.read ? 'font-medium text-[#0f172a]' : 'font-semibold text-[#0f172a]'}`}>
                    {n.title}
                  </p>
                  <span className="text-xs text-[#64748b]">{formatRelativeTime(n.createdAt)}</span>
                </div>
                <p className="text-xs text-[#475569] leading-relaxed">{n.message}</p>
              </div>
              {!n.read && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="text-xs font-medium text-[#2563eb] hover:underline whitespace-nowrap shrink-0"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
