import React, { useEffect, useState } from 'react';
import { Lock, MessageSquare } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { SwapChatPanel } from '../components/SwapChatPanel';
import { ErrorState, LoadingSpinner } from '../components/StateDisplays';
import { useAuth } from '../context/AuthContext';

export function SwapChatPage() {
  const { user } = useAuth();
  const gender = user?.student?.gender;
  const isGirl = gender === 'FEMALE';

  const accent = isGirl
    ? { bg: 'bg-rose-600', light: 'bg-rose-50 dark:bg-rose-950/30', border: 'border-rose-200 dark:border-rose-800', text: 'text-rose-700 dark:text-rose-300', badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900 dark:text-rose-300' }
    : { bg: 'bg-indigo-600', light: 'bg-indigo-50 dark:bg-indigo-950/30', border: 'border-indigo-200 dark:border-indigo-800', text: 'text-indigo-700 dark:text-indigo-300', badge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300' };

  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);

  const loadThreads = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/chat/threads');
      const data = res.data.data || [];
      setThreads(data);
      if (data.length > 0 && !selectedId) setSelectedId(data[0].id);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadThreads();
  }, []);

  const selectedThread = threads.find((t) => t.id === selectedId);

  if (loading) return <LoadingSpinner label="Loading swap chat threads…" />;
  if (error) return <ErrorState message={error} onRetry={loadThreads} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-indigo-600" />
            Swap Chat
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Private messaging between confirmed swap partners only
          </p>
        </div>
        <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full ${accent.badge}`}>
          {isGirl ? '♀ Girls Wing Only' : '♂ Boys Wing Only'}
        </span>
      </div>

      {/* Privacy banner */}
      <div className={`rounded-2xl p-4 ${accent.light} border ${accent.border} flex items-center gap-3 text-xs ${accent.text}`}>
        <Lock className="w-4 h-4 shrink-0" />
        <span>
          <strong>Swap-Only Chat:</strong> You can only message students you are matched with in a
          confirmed swap cycle. All messages are private and gender-separated — girls can only chat
          with girls in their swap, boys with boys.
        </span>
      </div>

      {threads.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
          <MessageSquare className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-semibold text-slate-500">No active swap chats</p>
          <p className="text-xs text-slate-400">
            Once you are matched in a swap cycle, a private chat with your swap partner will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Thread list */}
          <div className="lg:col-span-1 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400 px-1 mb-3">
              Your Swap Threads
            </h2>
            {threads.map((thread) => {
              const isSelected = thread.id === selectedId;
              const lastMsg = thread.lastMessage;
              return (
                <button
                  key={thread.id}
                  onClick={() => setSelectedId(thread.id)}
                  className={`w-full text-left rounded-2xl border p-4 transition-all ${
                    isSelected
                      ? `${accent.border} ${accent.light}`
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-bold">{thread.cycleCode}</span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      thread.status === 'AWAITING_ACCEPTANCE' ? 'bg-amber-100 text-amber-700' :
                      thread.status === 'AWAITING_WARDEN' ? 'bg-blue-100 text-blue-700' :
                      thread.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' :
                      'bg-slate-100 text-slate-500'
                    }`}>
                      {thread.status?.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {thread.participants?.length ?? 0} participant(s)
                  </p>
                  {lastMsg && (
                    <p className="mt-1.5 text-[11px] text-slate-400 truncate">
                      <span className="font-semibold">{lastMsg.sender?.name?.split(' ')[0]}: </span>
                      {lastMsg.content}
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {/* Chat panel */}
          <div className="lg:col-span-2">
            {selectedThread ? (
              <SwapChatPanel
                groupId={selectedThread.id}
                groupCode={selectedThread.cycleCode}
              />
            ) : (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-slate-400 text-sm">
                Select a swap thread to open the chat
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
