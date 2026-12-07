/**
 * Payload-First Security Test Suite for AI Powered Career Guidance Firestore Rules.
 * Run against the Firebase Emulator Suite (`@firebase/rules-unit-testing`).
 */
import assert from 'node:assert/strict';

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated resume read', collection: 'resumes', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user resume read', collection: 'resumes', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Blanket collection list without userId filter', collection: 'resume_analyses', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Identity spoofing userId on create', collection: 'resumes', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field isAdmin injection on user profile', collection: 'users', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Unverified email write attempt', collection: 'users', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Client-forged createdAt timestamp', collection: 'resumes', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Immutable userId mutation on update', collection: 'resumes', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Orphan resume_analysis pointing to missing resumeId', collection: 'resume_analyses', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Document ID poisoning > 128 chars', collection: 'saved_jobs', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Oversized rawText > 45000 chars', collection: 'resumes', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Non-admin write to job_listings catalog', collection: 'job_listings', expected: 'PERMISSION_DENIED' }
];

assert.equal(DIRTY_DOZEN_CASES.length, 12);
