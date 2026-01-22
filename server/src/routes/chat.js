import express from 'express';
import { requireFirebaseAuth } from '../middleware/requireFirebaseAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { ChatSession } from '../models/ChatSession.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { XrayCase } from '../models/XrayCase.js';
import { generateAssistantReply } from '../lib/aiChatProvider.js';
import { chatMessageLimiter } from '../middleware/rateLimiters.js';
import {
  isSubscriptionsEnforced,
  consumeScanContextChat,
  consumeGeneralChat,
  makePaywallPayload,
} from '../lib/subscriptions/enforce.js';
import { isReportActiveForPremiumActions } from '../lib/subscriptions/reportLocks.js';

const router = express.Router();

// GET /api/chat/sessions/default
router.get('/sessions/default', requireFirebaseAuth, requireRole(['user']), async (req, res) => {
  let session = await ChatSession.findOne({ userUid: req.user.uid }).sort({ createdAt: -1 });
  if (!session) {
    session = await ChatSession.create({ userUid: req.user.uid, title: 'X-ray Assistant' });
  }
  return res.json(session);
});

// POST /api/chat/sessions
router.post('/sessions', requireFirebaseAuth, async (req, res) => {
  const title = (req.body?.title || 'X-ray Assistant').toString().slice(0, 80);
  const session = await ChatSession.create({ userUid: req.user.uid, title });
  return res.json(session);
});

// GET /api/chat/sessions/:id/messages
router.get('/sessions/:id/messages', requireFirebaseAuth, requireRole(['user']), async (req, res) => {
  const session = await ChatSession.findOne({ _id: req.params.id, userUid: req.user.uid });
  if (!session) return res.status(404).json({ error: 'Session not found' });

  const messages = await ChatMessage.find({ sessionId: session._id, userUid: req.user.uid })
    .sort({ createdAt: 1 })
    .lean();

  return res.json(messages);
});

// POST /api/chat/sessions/:id/messages
// body: { content: string, xrayCaseId?: string }
router.post('/sessions/:id/messages', requireFirebaseAuth, requireRole(['user']), chatMessageLimiter, async (req, res) => {
  const session = await ChatSession.findOne({ _id: req.params.id, userUid: req.user.uid });
  if (!session) return res.status(404).json({ error: 'Session not found' });

  const content = (req.body?.content || '').toString().trim();
  if (!content) return res.status(400).json({ error: 'Message is empty' });
  if (content.length > 2000) {
    return res.status(400).json({ error: 'Message is too long (max 2000 characters)' });
  }
  if (content.length > 2000) {
    return res.status(400).json({ error: 'Message is too long (max 2000 characters).' });
  }

  const xrayCaseId = req.body?.xrayCaseId ? String(req.body.xrayCaseId) : null;
  let xray = null;
  if (xrayCaseId) {
    xray = await XrayCase.findOne({ _id: xrayCaseId, userUid: req.user.uid }).lean();
  }

  // Subscription enforcement (additive, gated by env).
  // - If xrayCaseId is provided and it is bound to an episode, this is "scan-context" chat.
  // - Otherwise it's "general" chat.
  if (isSubscriptionsEnforced()) {
    if (xrayCaseId && xray?.episodeId) {
      // Locked/older reports should not be usable for scan-context chat.
      const active = await isReportActiveForPremiumActions({
        userUid: req.user.uid,
        episodeId: String(xray.episodeId),
        reportId: xray._id,
        now: new Date(),
      });
      if (!active.isActive) {
        return res.status(402).json(
          makePaywallPayload({
            actionType: 'CHAT_SCAN_CONTEXT',
            message:
              'This report is locked for scan-context chat (only the most recent reports are active). Upgrade to unlock older reports for scan-context support.',
            episodeId: String(xray.episodeId),
            sourceHint: 'PLAN/TRIAL',
            reason: 'REPORT_LOCKED',
          })
        );
      }
      const consumed = await consumeScanContextChat({
        userUid: req.user.uid,
        episodeId: String(xray.episodeId),
        ip: req.ip,
        note: 'Chat message (scan-context)',
        chatSessionId: String(session._id),
        xrayCaseId: String(xray._id),
      });
      if (!consumed) {
        return res
          .status(402)
          .json(
            makePaywallPayload({
              actionType: 'CHAT_SCAN_CONTEXT',
              message: 'Scan-context chat quota reached. Upgrade your plan or activate a trial to continue.',
              episodeId: String(xray.episodeId),
              sourceHint: 'PLAN/TRIAL',
            })
          );
      }
    } else {
      const consumed = await consumeGeneralChat({
        userUid: req.user.uid,
        ip: req.ip,
        note: 'Chat message (general)',
        chatSessionId: String(session._id),
      });
      if (!consumed) {
        return res
          .status(402)
          .json(
            makePaywallPayload({
              actionType: 'CHAT_GENERAL',
              message: 'General chat quota reached. Try again later or upgrade to a plan.',
              episodeId: null,
              sourceHint: 'PLAN/TRIAL/FREE_BASE',
            })
          );
      }
    }
  }

  const userMsg = await ChatMessage.create({
    sessionId: session._id,
    userUid: req.user.uid,
    role: 'user',
    content,
    xrayCaseId: xray?._id
  });

  const assistantText = await generateAssistantReply({
    userMessage: content,
    context: { xray }
  });

  const assistantMsg = await ChatMessage.create({
    sessionId: session._id,
    userUid: req.user.uid,
    role: 'assistant',
    content: assistantText,
    xrayCaseId: xray?._id
  });

  return res.json({ user: userMsg, assistant: assistantMsg });
});

export default router;
