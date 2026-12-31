import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { MessageSquare, Send, ArrowLeftRight } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatKg, formatShortDate, transportLabel } from '../lib/constants';
import { EmptyState, LoadingState, StatusBadge } from '../components/UI';
import type { ChatMessage, DealRequest, MessageThread } from '../types';

export function MessagesPage() {
  const { user, notifyError } = useAuth();
  const [params, setParams] = useSearchParams();
  const requestedId = params.get('requestId');

  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(requestedId);
  const [activeRequest, setActiveRequest] = useState<DealRequest | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const isFarmer = user?.role === 'farmer';

  const loadThreads = async () => {
    setLoadingThreads(true);
    try {
      const data = await apiRequest<{ threads: MessageThread[] }>('/api/messages/threads');
      setThreads(data.threads);
      if (requestedId && data.threads.some((t) => t.request.id === requestedId)) {
        setSelectedId(requestedId);
      } else if (!selectedId && data.threads.length > 0) {
        setSelectedId(data.threads[0].request.id);
      }
    } catch (err: any) {
      notifyError(err.message || 'Could not load conversations.');
    } finally {
      setLoadingThreads(false);
    }
  };

  useEffect(() => {
    loadThreads();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setLoadingMessages(true);
    apiRequest<{ request: DealRequest; messages: ChatMessage[] }>(
      `/api/messages/${selectedId}`
    )
      .then((data) => {
        setActiveRequest(data.request);
        setMessages(data.messages);
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
      })
      .catch((err) => notifyError(err.message || 'Could not load messages.'))
      .finally(() => setLoadingMessages(false));
  }, [selectedId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !text.trim()) return;
    setSending(true);
    try {
      const data = await apiRequest<{ message: ChatMessage }>(
        `/api/messages/${selectedId}`,
        {
          method: 'POST',
          body: JSON.stringify({ text: text.trim() }),
        }
      );
      setMessages((prev) => [...prev, data.message]);
      setText('');
      setThreads((prev) =>
        prev.map((t) =>
          t.request.id === selectedId
            ? {
                ...t,
                lastMessage: data.message,
                messageCount: t.messageCount + 1,
                lastActivityAt: data.message.createdAt,
              }
            : t
        )
      );
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    } catch (err: any) {
      notifyError(err.message || 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  if (loadingThreads) return <LoadingState label="Loading conversations..." />;

  if (threads.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Messages</h1>
        <EmptyState
          icon={<MessageSquare className="h-7 w-7" />}
          title="No request conversations yet"
          description="To keep communication safe and organized, messages are available once a selling or purchase request is sent."
          action={
            <Link
              to={isFarmer ? '/farmer/find-buyers' : '/buyer/find-farmers'}
              className="btn-primary"
            >
              {isFarmer ? 'Find Buyers' : 'Find Farmers'}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Messages</h1>
        <p className="text-sm text-slate-600 mt-1">
          Discuss crop quality, quantity, pricing, transport, and delivery for your active requests.
        </p>
      </div>

      <div className="card-surface overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        {/* Thread List */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/50 max-h-[260px] lg:max-h-[600px] overflow-y-auto">
          <div className="p-3 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Request Threads ({threads.length})
          </div>
          {threads.map((t) => {
            const name = isFarmer ? t.request.buyer?.companyName : t.request.farmer?.fullName;
            const active = selectedId === t.request.id;
            return (
              <button
                key={t.request.id}
                onClick={() => {
                  setSelectedId(t.request.id);
                  setParams({ requestId: t.request.id });
                }}
                className={`w-full text-left p-3.5 border-b border-slate-100 transition ${
                  active ? 'bg-green-50 border-l-4 border-l-green-700' : 'hover:bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-sm text-slate-900 truncate">{name}</p>
                  <StatusBadge status={t.request.status} />
                </div>
                <p className="text-xs font-medium text-green-800 mt-0.5">
                  {t.request.code} • {t.request.cropName} ({formatKg(t.request.quantityKg)})
                </p>
                <p className="text-xs text-slate-500 truncate mt-1">
                  {t.lastMessage ? t.lastMessage.text : 'No messages yet — start discussing'}
                </p>
              </button>
            );
          })}
        </div>

        {/* Active Conversation */}
        <div className="lg:col-span-8 flex flex-col max-h-[600px]">
          {activeRequest && (
            <div className="px-4 py-3.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900">
                  {isFarmer
                    ? activeRequest.buyer?.companyName
                    : activeRequest.farmer?.fullName}
                </p>
                <p className="text-xs text-slate-600">
                  {activeRequest.code} • {activeRequest.cropName} •{' '}
                  {formatKg(activeRequest.quantityKg)} at{' '}
                  {formatINR(activeRequest.proposedPricePerKg)}/kg •{' '}
                  {transportLabel(activeRequest.transportArrangement)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={activeRequest.status} />
                <Link
                  to={isFarmer ? '/farmer/requests' : '/buyer/requests'}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Manage
                </Link>
              </div>
            </div>
          )}

          {/* Messages list */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#f9fbf9]">
            {loadingMessages ? (
              <LoadingState label="Loading messages..." />
            ) : messages.length === 0 ? (
              <div className="text-center py-12 text-sm text-slate-500">
                No messages yet. Ask about quality, packing, transport, or delivery timing!
              </div>
            ) : (
              messages.map((m) => {
                const mine = m.senderId === user?.id;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[11px] text-slate-500 mb-0.5 px-1">
                      {mine ? 'You' : m.senderName} • {formatShortDate(m.createdAt)}
                    </span>
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                        mine
                          ? 'bg-green-700 text-white rounded-br-sm'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSend} className="p-3 border-t border-slate-200 bg-white flex gap-2">
            <input
              className="input-field"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a message about quality, price, or delivery..."
            />
            <button type="submit" disabled={sending || !text.trim()} className="btn-primary !px-4">
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
