// Backward-compatible alias route.
// The primary implementation is now /api/medical-records.

import express from 'express';
import { requireFirebaseAuth } from '../middleware/requireFirebaseAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { MedicalRecord } from '../models/MedicalRecord.js';

const router = express.Router();

// GET /api/records -> list medical record metadata
router.get('/', requireFirebaseAuth, requireRole(['user']), async (req, res) => {
  const items = await MedicalRecord.find({ userUid: req.user.uid }).sort({ uploadedAt: -1 }).lean();
  res.json(items);
});

export default router;
