'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, Loader2, MessageSquare, Send, ShieldCheck, Users } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '@/lib/apiClient';
import { StatusBadge } from './StatusBadge';

export function SwapChatPanel({ groupId, currentUserId, compact = false }) {
    const [thread, setThread] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [messageText, setMessageText] = useState('');
    const [sending, setSending] = useState(false);
    const bottomRef = useRef(null);

    const fetchMessages = useCallback(async (silent = false) => {
        if (!groupId) return;
        if (!silent) setLoading(true);
        try {
            const res = await apiClient.get(`/chat/${groupId}/messages`);
            setThread(res.data.data);
            setError(null);
        } catch (err) {
            setError(getApiErrorMessage(err));
        } finally {
            if (!silent) setLoading(false);
        }
    }, [groupId]);

    useEffect(() => {
        fetchMessages(false);
        const timer = setInterval(() => fetchMessages(true), 3000);
        return () => clearInterval(timer);
    }, [fetchMessages]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [thread?.messages?.length]);

    const handleSend = async (e) => {
        e.preventDefault();
        const trimmed = messageText.trim();
        if (!trimmed || sending) return;
        setSending(true);
        try {
            const res = await apiClient.post(`/chat/${groupId}/messages`, { content: trimmed });
            setThread((prev) => prev
                ? { ...prev, messages: [...prev.messages, res.data.data] }
                : prev);
            setMessageText('');
        } catch (err) {
            setError(getApiErrorMessage(err));
        } finally {
            setSending(false);
        }
    };

    if (loading && !thread) {
        return (
            <div className="p-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                Loading private swap chat...
            </div>
        );
    }

    if (error && !thread) {
        return (
            <div className="p-5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                {error}
            </div>
        );
    }

    if (!thread) return null;

    const isGirls = thread.gender === 'FEMALE';
    const partners = thread.participants.filter((p) => p.userId !== currentUserId);

    return (
        <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className={`px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 ${
                isGirls
                    ? 'bg-rose-50/70 dark:bg-rose-950/20'
                    : 'bg-indigo-50/70 dark:bg-indigo-950/20'
            }`}>
                <div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <MessageSquare className={`w-4 h-4 ${isGirls ? 'text-rose-600' : 'text-indigo-600'}`} />
                        <span className="text-xs font-extrabold tracking-tight">
                            {thread.cycleCode} · {thread.type === 'DIRECT' ? 'Direct 2-Way Swap Chat' : `${thread.length}-Way Swap Chat`}
                        </span>
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            isGirls
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-200'
                                : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-200'
                        }`}>
                            {isGirls ? 'Girls Hostel Only' : 'Boys Hostel Only'}
                        </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                        <Users className="w-3 h-3" />
                        Matched with:{' '}
                        <strong className="text-slate-700 dark:text-slate-200">
                            {partners.map((p) => `${p.name} (${p.fromRoom.roomNumber})`).join(', ')}
                        </strong>
                    </p>
                </div>
                <StatusBadge status={thread.status} />
            </div>

            <div className="px-4 py-2 bg-emerald-50/60 dark:bg-emerald-950/20 border-b border-emerald-100 dark:border-emerald-900/50 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                    Private Swap Room: Only the {thread.participants.length} students selected for this swap can read or send messages here.
                </span>
            </div>

            <div className={`p-4 space-y-3 overflow-y-auto bg-slate-50/50 dark:bg-slate-950/40 ${compact ? 'h-64' : 'h-96'}`}>
                {thread.messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 px-4">
                        <MessageSquare className="w-8 h-8 mb-2 opacity-40" />
                        <p className="font-semibold text-slate-500 dark:text-slate-400">No messages yet</p>
                        <p className="mt-1">Say hello to coordinate your room inspection and swap timing!</p>
                    </div>
                ) : (
                    thread.messages.map((m) => {
                        const isMine = m.senderUserId === currentUserId;
                        return (
                            <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                                <div className="flex items-center gap-1.5 mb-1 px-1">
                                    <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                        {isMine ? 'You' : m.senderName}
                                    </span>
                                    <span className="text-[10px] text-slate-400">
                                        {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                </div>
                                <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-sm ${
                                    isMine
                                        ? isGirls
                                            ? 'bg-rose-600 text-white rounded-tr-sm'
                                            : 'bg-indigo-600 text-white rounded-tr-sm'
                                        : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-tl-sm'
                                }`}>
                                    {m.content}
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={bottomRef} />
            </div>

            {thread.canSend ? (
                <form onSubmit={handleSend} className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2">
                    <input
                        type="text"
                        value={messageText}
                        onChange={(e) => setMessageText(e.target.value)}
                        maxLength={1000}
                        placeholder="Message your matched swap partner..."
                        className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                        type="submit"
                        disabled={sending || !messageText.trim()}
                        className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-bold transition-colors disabled:opacity-50 ${
                            isGirls
                                ? 'bg-rose-600 hover:bg-rose-700'
                                : 'bg-indigo-600 hover:bg-indigo-700'
                        }`}
                    >
                        {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        Send
                    </button>
                </form>
            ) : (
                <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/70 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
                    <Lock className="w-3.5 h-3.5" />
                    <span>{thread.closedReason || 'Chatting is closed because this swap is no longer active.'}</span>
                </div>
            )}
        </div>
    );
}
