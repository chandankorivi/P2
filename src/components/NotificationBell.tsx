import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  MessageSquare,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Send,
  X,
  Star,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type { AppNotification } from '../types';

function formatTimeAgo(iso: string) {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function notifIcon(type: AppNotification['type']) {
  switch (type) {
    case 'message':
      return <MessageSquare className="h-4 w-4 text-sky-700" />;
    case 'request_accepted':
    case 'request_completed':
      return <CheckCircle2 className="h-4 w-4 text-emerald-700" />;
    case 'request_rejected':
    case 'request_cancelled':
      return <XCircle className="h-4 w-4 text-rose-600" />;
    case 'request_counteroffer':
      return <RefreshCw className="h-4 w-4 text-amber-700" />;
    case 'review':
      return <Star className="h-4 w-4 fill-amber-400 text-amber-500" />;
    default:
      return <Send className="h-4 w-4 text-green-700" />;
  }
}

export function NotificationBell({
  placement = 'sidebar',
}: {
  placement?: 'sidebar' | 'header';
}) {
  const { user, notifySuccess } = useAuth();
  const { lang } = useLanguage();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const seenIdsRef = useRef<Set<string> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const label =
    lang === 'hi' ? 'सूचनाएँ' : lang === 'te' ? 'నోటిఫికేషన్లు' : 'Alerts';

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiRequest<{
        notifications: AppNotification[];
        unreadCount: number;
      }>('/api/notifications');

      const nextList = data.notifications || [];

      // On subsequent polls, pop live toast alerts for any brand-new unread notifications
      if (seenIdsRef.current !== null) {
        const freshUnread = nextList.filter(
          (n) => !n.read && !seenIdsRef.current!.has(n.id)
        );
        for (const n of freshUnread.slice(0, 2)) {
          notifySuccess(`${n.title}: ${n.message}`);
        }
      }

      seenIdsRef.current = new Set(nextList.map((n) => n.id));
      setItems(nextList);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // silent polling failure
    }
  }, [user, notifySuccess]);

  useEffect(() => {
    seenIdsRef.current = null;
    fetchNotifications();
    const id = setInterval(fetchNotifications, 5000);
    return () => clearInterval(id);
  }, [fetchNotifications]);

  // Close popover when clicking outside
  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const markRead = async (n: AppNotification) => {
    if (!n.read) {
      setItems((prev) => prev.map((it) => (it.id === n.id ? { ...it, read: true } : it)));
      setUnreadCount((c) => Math.max(0, c - 1));
      apiRequest(`/api/notifications/${n.id}/read`, { method: 'PATCH' }).catch(() => {});
    }
    setOpen(false);
    if (n.link) navigate(n.link);
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((it) => ({ ...it, read: true })));
    setUnreadCount(0);
    await apiRequest('/api/notifications/read-all', { method: 'PATCH' }).catch(() => {});
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          fetchNotifications();
        }}
        className={`relative inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-green-950 hover:bg-green-50 transition ${
          placement === 'sidebar' ? 'w-full justify-between' : ''
        }`}
        aria-label="Open alerts and notifications"
      >
        <span className="inline-flex items-center gap-2">
          <Bell className="h-4 w-4 text-green-800" />
          {placement === 'sidebar' && <span>{label}</span>}
        </span>
        {unreadCount > 0 ? (
          <span className="inline-flex items-center justify-center rounded-full bg-rose-600 text-white text-[10px] font-bold min-w-[20px] h-5 px-1.5">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : (
          placement === 'sidebar' && <span className="text-[11px] text-slate-400">0</span>
        )}
      </button>

      {open && (
        <div
          className={`z-50 w-[330px] sm:w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl border border-emerald-200 bg-white shadow-2xl overflow-hidden ${
            placement === 'sidebar'
              ? 'fixed left-4 top-20 lg:left-[264px] lg:top-16'
              : 'absolute right-0 top-12'
          }`}
        >
          <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#09371f] text-white">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-emerald-300" />
              <h3 className="text-sm font-bold">
                {label} {unreadCount > 0 ? `(${unreadCount})` : ''}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-2 py-1 text-[11px] font-semibold"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 hover:bg-white/15"
                aria-label="Close alerts"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-slate-500">
                No alerts yet. You&apos;ll see message and request updates here.
              </div>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => markRead(n)}
                  className={`w-full text-left px-4 py-3 flex items-start gap-3 transition hover:bg-emerald-50/70 ${
                    !n.read ? 'bg-emerald-50/60' : 'bg-white'
                  }`}
                >
                  <div className="mt-0.5 rounded-xl bg-white border border-slate-200 p-2 shrink-0">
                    {notifIcon(n.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 leading-snug">
                        {n.title}
                      </p>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatTimeAgo(n.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                      {n.message}
                    </p>
                  </div>
                  {!n.read && (
                    <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-green-600 shrink-0" />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
