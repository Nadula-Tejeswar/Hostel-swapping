import { Router } from 'express';
import { SwapGroupStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AppError } from '../lib/errors';
import { authenticateJWT, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

const ACTIVE_CHAT_STATUSES: SwapGroupStatus[] = [
  'AWAITING_ACCEPTANCE',
  'AWAITING_WARDEN',
  'APPROVED',
  'COMPLETED',
];

const sendMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(1000, 'Message cannot exceed 1000 characters.'),
});

export function canChatInSwapGroup(params: {
  studentId: string;
  studentGender: string;
  groupStatus: SwapGroupStatus;
  participants: Array<{ studentId: string; student: { gender: string } }>;
}): { allowedToView: boolean; allowedToSend: boolean; reason?: string } {
  const { studentId, studentGender, groupStatus, participants } = params;

  const isParticipant = participants.some((p) => p.studentId === studentId);
  if (!isParticipant) {
    return {
      allowedToView: false,
      allowedToSend: false,
      reason: 'Only the students selected together for this swap can chat here.',
    };
  }

  const allSameGender = participants.every((p) => p.student.gender === studentGender);
  if (!allSameGender || (studentGender !== 'MALE' && studentGender !== 'FEMALE')) {
    return {
      allowedToView: false,
      allowedToSend: false,
      reason: 'Boys and Girls hostel chats are strictly separated.',
    };
  }

  const isActiveStatus = ACTIVE_CHAT_STATUSES.includes(groupStatus);
  if (!isActiveStatus) {
    return {
      allowedToView: true,
      allowedToSend: false,
      reason: `This swap is ${groupStatus.toLowerCase()}, so chatting is closed.`,
    };
  }

  return { allowedToView: true, allowedToSend: true };
}

router.use(authenticateJWT, requireRole('STUDENT'));

router.get('/threads', async (req, res, next) => {
  try {
    const student = await prisma.student.findUnique({
      where: { userId: req.user!.userId },
      select: { id: true, gender: true },
    });

    if (!student) {
      res.json({ success: true, data: [] });
      return;
    }

    const groups = await prisma.swapGroup.findMany({
      where: {
        participants: {
          some: { studentId: student.id },
        },
      },
      include: {
        participants: {
          orderBy: { stepOrder: 'asc' },
          include: {
            student: {
              include: {
                user: { select: { id: true, name: true, email: true } },
              },
            },
            fromRoom: { select: { id: true, roomNumber: true, type: true, gender: true } },
            fromBed: { select: { id: true, bedLabel: true } },
            toRoom: { select: { id: true, roomNumber: true, type: true, gender: true } },
            toBed: { select: { id: true, bedLabel: true } },
          },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: {
            sender: {
              include: {
                user: { select: { id: true, name: true } },
              },
            },
          },
        },
        _count: {
          select: { messages: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const threads = groups
      .filter((g) => g.participants.every((p) => p.student.gender === student.gender))
      .map((g) => {
        const access = canChatInSwapGroup({
          studentId: student.id,
          studentGender: student.gender,
          groupStatus: g.status,
          participants: g.participants,
        });
        const lastMsg = g.messages[0] ?? null;

        return {
          id: g.id,
          cycleCode: g.cycleCode,
          type: g.type,
          length: g.length,
          status: g.status,
          gender: student.gender,
          canSend: access.allowedToSend,
          closedReason: access.allowedToSend ? null : access.reason || null,
          messageCount: g._count.messages,
          lastMessage: lastMsg
            ? {
                id: lastMsg.id,
                content: lastMsg.content,
                createdAt: lastMsg.createdAt,
                senderStudentId: lastMsg.senderId,
                senderUserId: lastMsg.sender.user.id,
                senderName: lastMsg.sender.user.name,
              }
            : null,
          participants: g.participants.map((p) => ({
            id: p.id,
            studentId: p.studentId,
            userId: p.student.user.id,
            name: p.student.user.name,
            rollNumber: p.student.rollNumber,
            gender: p.student.gender,
            decision: p.decision,
            fromRoom: p.fromRoom,
            fromBed: p.fromBed,
            toRoom: p.toRoom,
            toBed: p.toBed,
          })),
        };
      });

    res.json({ success: true, data: threads });
  } catch (err) {
    next(err);
  }
});

router.get('/:groupId/messages', async (req, res, next) => {
  try {
    const student = await prisma.student.findUnique({
      where: { userId: req.user!.userId },
      select: { id: true, gender: true },
    });

    if (!student) {
      throw new AppError(403, 'FORBIDDEN', 'Only students can access swap chat.');
    }

    const group = await prisma.swapGroup.findUnique({
      where: { id: String(req.params.groupId) },
      include: {
        participants: {
          orderBy: { stepOrder: 'asc' },
          include: {
            student: {
              include: {
                user: { select: { id: true, name: true, email: true } },
              },
            },
            fromRoom: { select: { id: true, roomNumber: true, type: true } },
            fromBed: { select: { id: true, bedLabel: true } },
            toRoom: { select: { id: true, roomNumber: true, type: true } },
            toBed: { select: { id: true, bedLabel: true } },
          },
        },
      },
    });

    if (!group) {
      throw new AppError(404, 'NOT_FOUND', 'Swap group not found.');
    }

    const access = canChatInSwapGroup({
      studentId: student.id,
      studentGender: student.gender,
      groupStatus: group.status,
      participants: group.participants,
    });

    if (!access.allowedToView) {
      throw new AppError(403, 'FORBIDDEN', access.reason || 'Chat access denied.');
    }

    const messages = await prisma.swapMessage.findMany({
      where: { swapGroupId: group.id },
      orderBy: { createdAt: 'asc' },
      include: {
        sender: {
          include: {
            user: { select: { id: true, name: true } },
          },
        },
      },
    });

    res.json({
      success: true,
      data: {
        swapGroupId: group.id,
        cycleCode: group.cycleCode,
        type: group.type,
        length: group.length,
        status: group.status,
        gender: student.gender,
        canSend: access.allowedToSend,
        closedReason: access.allowedToSend ? null : access.reason || null,
        participants: group.participants.map((p) => ({
          studentId: p.studentId,
          userId: p.student.user.id,
          name: p.student.user.name,
          rollNumber: p.student.rollNumber,
          decision: p.decision,
          fromRoom: p.fromRoom,
          fromBed: p.fromBed,
          toRoom: p.toRoom,
          toBed: p.toBed,
        })),
        messages: messages.map((m) => ({
          id: m.id,
          swapGroupId: m.swapGroupId,
          senderStudentId: m.senderId,
          senderUserId: m.sender.user.id,
          senderName: m.sender.user.name,
          senderRollNumber: m.sender.rollNumber,
          content: m.content,
          createdAt: m.createdAt,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:groupId/messages',
  validateBody(sendMessageSchema),
  async (req, res, next) => {
    try {
      const student = await prisma.student.findUnique({
        where: { userId: req.user!.userId },
        include: {
          user: { select: { id: true, name: true } },
        },
      });

      if (!student) {
        throw new AppError(403, 'FORBIDDEN', 'Only students can send swap chat messages.');
      }

      const group = await prisma.swapGroup.findUnique({
        where: { id: String(req.params.groupId) },
        include: {
          participants: {
            include: {
              student: { select: { id: true, gender: true } },
            },
          },
        },
      });

      if (!group) {
        throw new AppError(404, 'NOT_FOUND', 'Swap group not found.');
      }

      const access = canChatInSwapGroup({
        studentId: student.id,
        studentGender: student.gender,
        groupStatus: group.status,
        participants: group.participants,
      });

      if (!access.allowedToView) {
        throw new AppError(403, 'FORBIDDEN', access.reason || 'Chat access denied.');
      }

      if (!access.allowedToSend) {
        throw new AppError(400, 'CHAT_CLOSED', access.reason || 'Chat is closed for this swap.');
      }

      const created = await prisma.swapMessage.create({
        data: {
          swapGroupId: group.id,
          senderId: student.id,
          content: req.body.content,
        },
      });

      res.status(201).json({
        success: true,
        data: {
          id: created.id,
          swapGroupId: created.swapGroupId,
          senderStudentId: created.senderId,
          senderUserId: student.user.id,
          senderName: student.user.name,
          senderRollNumber: student.rollNumber,
          content: created.content,
          createdAt: created.createdAt,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
