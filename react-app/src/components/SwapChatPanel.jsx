import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, MessageSquare, Send, X } from 'lucide-react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';

/**
 * SwapChatPanel — real-time swap-only chat
 * Only the students in the same swap group may chat.
 * Gender separation is enforced server-side.
 *
 * Props:
 *   groupId   — SwapGroup ID
 *   groupCode — e.g. "CYC-101" (shown in header)
 *   compact   — boolean; smaller UI for embedding inside SwapMatchesPage
 *   onClose   — optional close handler (compact mode)
 */
export function SwapChatPanel({ groupId, groupCode, compact = false, onClose }) {
  const { user } = useAuth();
  const gender = user?.student?.gender;
  const isGirl = gender === 'FEMALE';

  const accent = isGirl
    ? { ring: 'ring-rose-400', bg: 'bg-rose-600', text: 'text-rose-700', light: 'bg-rose-50 dark:bg-rose-950/40', border: 'border-rose-200 dark:border-rose-800' }
    : { ring: 'ring-indigo-400', bg: 'bg-indigo-600', text: 'text-indigo-700', light: 'bg-indigo-50 dark:bg-indigo-950/40', border: 'border-indigo-200 dark:border-indigo-800' };

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [closed, setClosed] = useState(false);
  const bottomRef = useRef(null);
  const pollRef = useRef(null);

  const fetchMessages = async () => {
    try {
      const res = await apiClient.get(`/chat/${groupId}/messages`);
      const data = res.data.data || [];
      setMessages(data);
      setClosed(false);
    } catch (err) {
      if (err?.response?.status === 403) setClosed(true);
    }
  };

  useEffect(() => {
    if (!groupId) return;
    fetchMessages();
    pollRef.current = setInterval(fetchMessages, 3000);
    return () => clearInterval(pollRef.current);
  }, [groupId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!text.trim() || sending || closed) return;
    setSending(true);
    try {
      await apiClient.post(`/chat/${groupId}/messages`, { content: text.trim() });
      setText('');
      await fetchMessages();
    } catch {
      /* ignore */
    } finally {
      setSending(false);
    }
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const heightClass = compact ? 'h-64' : 'h-80';

  return (
    <div className={`rounded-2xl border ${accent.border} ${accent.light} flex flex-col overflow-hidden`}>
      {/* Header */}
      <div className={`${accent.bg} text-white px-4 py-2.5 flex items-center justify-between`}>
        <div className="flex items-center gap-2 text-sm font-bold">
          <MessageSquare className="w-4 h-4" />
          <span>Swap Chat — {groupCode}</span>
          {isGirl ? (
            <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full">Girls Wing</span>
          ) : (
            <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full">Boys Wing</span>
          )}
        </div>
        {onClose && (
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/20">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Privacy notice */}
      <div className="px-3 py-1.5 text-[10px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700 flex items-center gap-1.5">
        <Lock className="w-3 h-3 shrink-0" />
        Private to swap participants only · Same gender wing enforced
      </div>

      {/* Messages */}
      <div className={`flex-1 overflow-y-auto px-3 py-3 space-y-2 ${heightClass}`}>
        {closed ? (
          <div className="flex items-center justify-center h-full text-xs text-slate-400">
            Chat not available for this swap
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-slate-400">
            <MessageSquare className="w-8 h-8 opacity-30" />
            <span className="text-xs">No messages yet — say hello to your swap partner!</span>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.sender?.user?.id === user?.id;
            return (
              <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-xs shadow-sm ${isMine
                  ? `${accent.bg} text-white rounded-br-sm`
                  : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                }`}>
                  {!isMine && (
                    <p className={`text-[10px] font-bold mb-0.5 ${accent.text} dark:text-opacity-80`}>
                      {msg.sender?.name}
                    </p>
                  )}
                  <p className="leading-relaxed">{msg.content}</p>
                  <p className={`text-[9px] mt-1 ${isMine ? 'text-white/60' : 'text-slate-400'}`}>
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-3 py-2.5 border-t border-slate-200 dark:border-slate-700 flex items-end gap-2">
        {closed ? (
          <p className="text-xs text-slate-400 flex-1 text-center">This swap is no longer active</p>
        ) : (
          <>
            <textarea
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKey}
              maxLength={1000}
              placeholder="Message your swap partner…"
              className="flex-1 resize-none px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            <button
              onClick={handleSend}
              disabled={sending || !text.trim()}
              className={`p-2.5 rounded-xl ${accent.bg} text-white hover:opacity-90 disabled:opacity-40 transition-opacity`}
            >
              <Send className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
