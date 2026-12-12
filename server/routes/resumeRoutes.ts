import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Router, type Response } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import multer from 'multer';
import { z } from 'zod';
import { getConfig } from '../config.ts';
import {
  getAdminFirestore,
  optionalUploadAuth,
  type AuthenticatedRequest,
} from '../firebaseAdmin.ts';
import {
  detectMissingSections,
  parseResumeBytes,
  ResumeExtractionError,
} from '../services/resumeParser.ts';
import { safeResolvePath, uploadRateLimiter } from '../utils/security.ts';
import { HttpValidationError, validateSafeId, validateUploadMetadata } from '../utils/validators.ts';

const verifySchema = z.object({
  resume_id: z.string().min(1).max(128),
  raw_text: z.string().min(1).max(45000),
  consent_given: z.boolean().default(true),
  file_name: z.string().max(200).optional(),
});

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: getConfig().maxUploadBytes },
});

export const resumeRouter = Router();

resumeRouter.post(
  '/upload',
  optionalUploadAuth,
  uploadRateLimiter,
  uploadMiddleware.single('file'),
  async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const consentGiven = String(req.body?.consent_given || '').toLowerCase() === 'true';
    const ocrEnabled = String(req.body?.ocr_enabled || '').toLowerCase() === 'true';

    if (!consentGiven) {
      res.status(400).json({
        detail: 'Explicit user consent is required before processing and retaining resumes.',
      });
      return;
    }

    if (!req.file) {
      res.status(400).json({ detail: 'Resume file is required.' });
      return;
    }

    const cfg = getConfig();
    let fileType: 'pdf' | 'docx';
    try {
      fileType = validateUploadMetadata(
        req.file.originalname,
        req.file.mimetype,
        req.file.buffer,
        cfg.maxUploadBytes,
      );
    } catch (err) {
      if (err instanceof HttpValidationError) {
        res.status(err.statusCode).json({ detail: err.message });
        return;
      }
      throw err;
    }

    const resumeId = `res_${crypto.randomBytes(8).toString('hex')}`;
    let safePath: string | null = null;
    try {
      safePath = safeResolvePath(cfg.uploadDir, `${user.uid}_${resumeId}.${fileType}`);
      await fs.writeFile(safePath, req.file.buffer);
    } catch {
      // Temp disk write is optional; continue processing directly from memory buffer.
      safePath = null;
    }

    let extracted: Awaited<ReturnType<typeof parseResumeBytes>>;
    try {
      extracted = await parseResumeBytes(req.file.buffer, fileType, ocrEnabled);
    } catch (err) {
      if (safePath) {
        await fs.unlink(safePath).catch(() => undefined);
      }
      const status = err instanceof ResumeExtractionError ? err.statusCode : 422;
      const msg = err instanceof Error ? err.message : 'Unable to parse uploaded resume.';
      res.status(status).json({ detail: msg });
      return;
    }

    const cleanFileName = path.basename(req.file.originalname || `resume.${fileType}`).slice(0, 200);
    const trimmedText = extracted.rawText.slice(0, 45000);

    // Skip Firestore automatically in DEVELOPMENT_MODE or when server credentials are unavailable
    try {
      const db = getAdminFirestore();
      if (db) {
        const firestoreMethod = extracted.method === 'ocr' ? 'ocr' : 'browser-verified';
        await db.collection('resumes').doc(resumeId).set({
          resumeId,
          userId: user.uid,
          fileName: cleanFileName,
          fileType,
          fileSizeBytes: req.file.buffer.length,
          extractionMethod: firestoreMethod,
          rawText: trimmedText,
          missingSections: extracted.missingSections,
          consentGiven: true,
          status: 'extracted',
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    } catch {
      // Local / client persistence handles storage when Firestore Admin is unavailable.
    }

    res.json({
      resume_id: resumeId,
      file_name: cleanFileName,
      file_type: fileType,
      file_size_bytes: req.file.buffer.length,
      extraction_method: extracted.method,
      raw_text: trimmedText,
      missing_sections: extracted.missingSections,
      status: 'extracted',
      auth_mode: user.authMode,
      warning: user.authWarning || null,
    });
  },
);

resumeRouter.post(
  '/verify',
  optionalUploadAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ detail: 'Invalid resume verification payload.' });
      return;
    }

    try {
      validateSafeId(parsed.data.resume_id, 'resume_id');
    } catch (err) {
      if (err instanceof HttpValidationError) {
        res.status(err.statusCode).json({ detail: err.message });
        return;
      }
      throw err;
    }

    if (!parsed.data.consent_given) {
      res.status(400).json({ detail: 'Consent is required.' });
      return;
    }

    const missing = detectMissingSections(parsed.data.raw_text);
    try {
      const db = getAdminFirestore();
      if (db) {
        const docRef = db.collection('resumes').doc(parsed.data.resume_id);
        const snap = await docRef.get();
        if (snap.exists && snap.data()?.userId !== user.uid) {
          res.status(403).json({ detail: 'Access denied to this resume.' });
          return;
        }
        await docRef.set(
          {
            resumeId: parsed.data.resume_id,
            userId: user.uid,
            rawText: parsed.data.raw_text,
            missingSections: missing,
            status: 'verified',
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
      }
    } catch {
      // Client handles local/Firestore persistence directly when server Firestore is skipped.
    }

    res.json({
      resume_id: parsed.data.resume_id,
      missing_sections: missing,
      status: 'verified',
      auth_mode: user.authMode,
      warning: user.authWarning || null,
    });
  },
);
