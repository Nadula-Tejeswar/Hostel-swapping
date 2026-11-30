import { describe, expect, it } from 'vitest';
import { canChatInSwapGroup } from '../routes/chat.routes';

describe('Swap-Only Chat & Strict Gender Separation', () => {
  const twoPersonBoysSwap = [
    { studentId: 'boy-1', student: { gender: 'MALE' } },
    { studentId: 'boy-2', student: { gender: 'MALE' } },
  ];

  it('allows the two matched swap participants of the same gender to view and send messages', () => {
    const res1 = canChatInSwapGroup({
      studentId: 'boy-1',
      studentGender: 'MALE',
      groupStatus: 'AWAITING_ACCEPTANCE',
      participants: twoPersonBoysSwap,
    });
    const res2 = canChatInSwapGroup({
      studentId: 'boy-2',
      studentGender: 'MALE',
      groupStatus: 'AWAITING_WARDEN',
      participants: twoPersonBoysSwap,
    });

    expect(res1.allowedToView).toBe(true);
    expect(res1.allowedToSend).toBe(true);
    expect(res2.allowedToView).toBe(true);
    expect(res2.allowedToSend).toBe(true);
  });

  it('blocks any third student who is NOT selected in the swap group', () => {
    const outsider = canChatInSwapGroup({
      studentId: 'boy-3',
      studentGender: 'MALE',
      groupStatus: 'AWAITING_ACCEPTANCE',
      participants: twoPersonBoysSwap,
    });

    expect(outsider.allowedToView).toBe(false);
    expect(outsider.allowedToSend).toBe(false);
  });

  it('blocks cross-gender chat access even if misconfigured', () => {
    const mixedGroup = [
      { studentId: 'boy-1', student: { gender: 'MALE' } },
      { studentId: 'girl-1', student: { gender: 'FEMALE' } },
    ];
    const res = canChatInSwapGroup({
      studentId: 'boy-1',
      studentGender: 'MALE',
      groupStatus: 'AWAITING_ACCEPTANCE',
      participants: mixedGroup,
    });

    expect(res.allowedToView).toBe(false);
    expect(res.allowedToSend).toBe(false);
  });

  it('closes sending messages when the swap group is dissolved or rejected', () => {
    const dissolved = canChatInSwapGroup({
      studentId: 'boy-1',
      studentGender: 'MALE',
      groupStatus: 'DISSOLVED',
      participants: twoPersonBoysSwap,
    });
    const rejected = canChatInSwapGroup({
      studentId: 'boy-2',
      studentGender: 'MALE',
      groupStatus: 'REJECTED',
      participants: twoPersonBoysSwap,
    });

    expect(dissolved.allowedToView).toBe(true);
    expect(dissolved.allowedToSend).toBe(false);
    expect(rejected.allowedToView).toBe(true);
    expect(rejected.allowedToSend).toBe(false);
  });
});
