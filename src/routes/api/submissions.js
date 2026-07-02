import { Router } from 'express';
import { randomUUID } from 'crypto';
import cors from 'cors';
import { ingestionRateLimiter } from '../../middleware/rateLimit.js';
import {
  allowedOriginsStore,
  computeContentHash,
  getClientIp,
  mergeServerMetadata,
  normalizeDataJson,
  resolveSourceDomain,
  serializeJsonElement,
  submissionQueue,
} from '../../services/index.js';

const router = Router();

const ingestionCors = cors({
  origin: true,
  methods: ['POST', 'OPTIONS'],
  allowedHeaders: '*',
});

function buildServerMetadata(req) {
  return {
    clientIp: getClientIp(req),
    userAgent: req.headers['user-agent'] || null,
    acceptLanguage: req.headers['accept-language'] || null,
    referer: req.headers.referer || null,
    origin: req.headers.origin || null,
    receivedAtUtc: new Date().toISOString(),
  };
}

router.options('/', ingestionCors);
router.post('/', ingestionCors, ingestionRateLimiter, async (req, res) => {
  try {
    const dto = req.body;
    const data = dto.data ?? dto.Data;
    if (!dto || data === undefined) {
      return res.status(400).json({ success: false, message: 'Data is required' });
    }

    let dataJson = serializeJsonElement(data);

    const originHeader = req.headers.origin || null;
    const refererHeader = req.headers.referer || null;
    const source = resolveSourceDomain(req);
    const isVerified = allowedOriginsStore.isVerified(source, originHeader, refererHeader);

    const serverMeta = buildServerMetadata(req);
    dataJson = mergeServerMetadata(dataJson, serverMeta);
    dataJson = normalizeDataJson(dataJson);

    const contentHash = computeContentHash(source, dataJson);
    const queued = {
      Id: randomUUID(),
      Source: source,
      IsVerifiedOrigin: isVerified,
      ContentHash: contentHash,
      DataJson: dataJson,
      CreatedAt: new Date(),
    };

    await submissionQueue.queueSubmission(queued);
    return res.json({ success: true, message: 'Queued' });
  } catch (error) {
    console.error('Ingestion API error:', error);
    return res.status(500).json({ success: false, message: 'Failed to queue submission' });
  }
});

export default router;
