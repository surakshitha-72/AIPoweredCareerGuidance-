# Security Specification — AI Powered Career Guidance

## 1. Data Invariants
1. **User Isolation**: Every document in `users`, `resumes`, `resume_analyses`, `career_recommendations`, `saved_jobs`, and `skill_gap_reports` belongs strictly to a single verified `request.auth.uid`. No user can read, list, create, update, or delete another user's documents.
2. **Verified Email Identity**: All writes and private reads require `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential Integrity**:
   - `resume_analyses` must reference an existing `resumes/{resumeId}` owned by `request.auth.uid`.
   - `career_recommendations` and `skill_gap_reports` must reference an existing `resume_analyses/{analysisId}` owned by `request.auth.uid`.
4. **Immutable Ownership & Timestamps**: `userId`/`uid` and `createdAt` cannot be modified after document creation. `createdAt` and `updatedAt` must match `request.time`.
5. **Bounded Payloads & Strict Keys**: Every collection enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, string `.size()` bounds, and list `.size()` bounds.
6. **Authorized Job Catalog Integrity**: `job_listings` is read-only for authenticated users; writes require admin verification.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Resume Read**: Unauthenticated client calls `getDoc(doc(db, 'resumes', 'res_1'))`.
2. **Cross-User Resume Read**: User B (`uid_b`) calls `getDoc(doc(db, 'resumes', 'res_of_user_a'))`.
3. **Blanket Collection List**: User B calls `getDocs(collection(db, 'resume_analyses'))` without filtering by `where('userId', '==', 'uid_b')`.
4. **Identity Spoofing on Create**: User B creates `/resumes/res_spoof` with `userId: 'uid_a'`.
5. **Shadow Field Injection**: User A creates `/users/uid_a` including an extra ghost field `isAdmin: true`.
6. **Email Unverified Write**: Authenticated user with `email_verified: false` tries to create `/users/uid_unverified`.
7. **Timestamp Forgery**: User A creates `/resumes/res_time` with a backdated client timestamp `createdAt` not equal to `request.time`.
8. **Immutable Owner Mutation**: User A updates `/resumes/res_1` to change `userId` to `'uid_b'`.
9. **Orphan Analysis Creation**: User A creates `/resume_analyses/ana_orphan` pointing to non-existent `resumeId: 'missing_res'`.
10. **ID Poisoning**: User A writes `/saved_jobs/${'x'.repeat(300)}` exceeding 128-character ID limits.
11. **Oversized Text Payload**: User A creates `/resumes/res_huge` with `rawText` larger than 45,000 characters.
12. **Unauthorized Job Catalog Mutation**: Non-admin user tries to create or update `/job_listings/job_fake`.
