'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeftRight, Lock, MessageSquare, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { EmptyState, ErrorState, LoadingSpinner } from '@/components/StateDisplays';
import { StatusBadge } from '@/components/StatusBadge';
import { SwapChatPanel } from '@/components/SwapChatPanel';
import { useAuth } from '@/context/Providers';
import { apiClient, getApiErrorMessage } from '@/lib/apiClient';

function SwapChatContent() {
    const { user } = useAuth();
    const searchParams = useSearchParams();
    const initialGroupId = searchParams.get('groupId');
    const [threads, setThreads] = useState([]);
    const [selectedGroupId, setSelectedGroupId] = useState(initialGroupId || null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadThreads = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await apiClient.get('/chat/threads');
            const list = res.data.data || [];
            setThreads(list);
            if (list.length > 0) {
                setSelectedGroupId((prev) => (prev && list.some((t) => t.id === prev) ? prev : list[0].id));
            }
        } catch (err) {
            setError(getApiErrorMessage(err));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadThreads();
    }, []);

    if (loading) return <LoadingSpinner label="Loading your matched swap chats..." />;
    if (error) return <ErrorState message={error} onRetry={loadThreads} />;

    const gender = user?.student?.gender;
    const isGirls = gender === 'FEMALE';

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2.5">
                        <h1 className="text-2xl font-extrabold tracking-tight">Swap Partner Chat</h1>
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            isGirls
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                        }`}>
                            {isGirls ? 'Girls Hostel Wing' : 'Boys Hostel Wing'}
                        </span>
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        Private messaging strictly between students matched together in a room swap.
                    </p>
                </div>

                <Link href="/swap-matches" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800">
                    <ArrowLeftRight className="w-4 h-4 text-indigo-600" /> View Swap Matches
                </Link>
            </div>

            <div className="rounded-2xl p-4 bg-slate-100/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3 text-xs text-slate-700 dark:text-slate-300">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>
                    <strong>Strict Chat Isolation:</strong> Only the students selected in the same swap match can chat with each other. Boys and Girls portals are completely separated.
                </span>
            </div>

            {threads.length === 0 ? (
                <EmptyState
                    title="No Swap Chat Available Yet"
                    description="Chat unlocks automatically once your room exchange request is matched with compatible swap partner(s)."
                    action={
                        <Link href="/exchange/new" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold">
                            Request Room Exchange
                        </Link>
                    }
                />
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="space-y-2.5">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
                            Your Matched Swaps ({threads.length})
                        </p>
                        {threads.map((t) => {
                            const partners = t.participants.filter((p) => p.userId !== user?.id);
                            const selected = t.id === selectedGroupId;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setSelectedGroupId(t.id)}
                                    className={`w-full text-left p-4 rounded-2xl border transition-all ${
                                        selected
                                            ? isGirls
                                                ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 shadow-sm'
                                                : 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30 shadow-sm'
                                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2 mb-1.5">
                                        <span className="font-mono text-xs font-extrabold">{t.cycleCode}</span>
                                        <StatusBadge status={t.status} />
                                    </div>
                                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                        {partners.map((p) => p.name).join(' · ')}
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                        {t.participants.map((p) => p.fromRoom.roomNumber).join(' → ')}
                                    </p>
                                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                                        <span className="truncate max-w-[180px]">
                                            {t.lastMessage ? `${t.lastMessage.senderName.split(' ')[0]}: ${t.lastMessage.content}` : 'No messages yet'}
                                        </span>
                                        {!t.canSend && <Lock className="w-3 h-3 text-slate-400 shrink-0" />}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    <div className="lg:col-span-2">
                        {selectedGroupId ? (
                            <SwapChatPanel groupId={selectedGroupId} currentUserId={user?.id} />
                        ) : (
                            <EmptyState title="Select a Swap Match" description="Choose a matched swap on the left to open the private chat." />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default function SwapChatPage() {
    return (
        <AppShell roles={['STUDENT']}>
            <SwapChatContent />
        </AppShell>
    );
}
