import { Router, type Response } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { getAdminFirestore, requireAuth, type AuthenticatedRequest } from '../firebaseAdmin.ts';

const userProfileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  consent_accepted: z.boolean().optional().default(false),
});

export const userRouter = Router();

userRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const db = getAdminFirestore();
  if (!db) {
    res.json({
      uid: user.uid,
      name: user.name,
      email: user.email,
      authMode: user.authMode,
      storage: 'local',
    });
    return;
  }

  try {
    const docRef = db.collection('users').doc(user.uid);
    const snap = await docRef.get();
    if (snap.exists) {
      res.json(snap.data());
      return;
    }

    const payload = {
      uid: user.uid,
      name: user.name,
      email: user.email,
      photoUrl: user.picture || '',
      consentAccepted: false,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    await docRef.set(payload);
    res.json({ uid: user.uid, name: user.name, email: user.email });
  } catch {
    res.json({
      uid: user.uid,
      name: user.name,
      email: user.email,
      authMode: user.authMode,
      storage: 'local',
    });
  }
});

userRouter.put('/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const parsed = userProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: 'Invalid profile update payload.' });
    return;
  }

  const db = getAdminFirestore();
  if (!db) {
    res.json({
      uid: user.uid,
      name: parsed.data.name,
      consent_accepted: parsed.data.consent_accepted,
      authMode: user.authMode,
      storage: 'local',
    });
    return;
  }

  try {
    await db.collection('users').doc(user.uid).set(
      {
        uid: user.uid,
        name: parsed.data.name,
        email: user.email,
        consentAccepted: parsed.data.consent_accepted,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    res.json({
      uid: user.uid,
      name: parsed.data.name,
      consent_accepted: parsed.data.consent_accepted,
    });
  } catch {
    res.json({
      uid: user.uid,
      name: parsed.data.name,
      consent_accepted: parsed.data.consent_accepted,
      authMode: user.authMode,
      storage: 'local',
    });
  }
});
