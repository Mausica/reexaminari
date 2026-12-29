# Security Specification — AFAHC Secretariat Firestore Rules

## 1. Data Invariants
1. **Verified Institutional Identity**: All authenticated writes require `request.auth != null && request.auth.token.email_verified == true` and an authorized institutional email (`@std.afahc.ro`, `@sec.afahc.ro`, `@afahc.ro`, or the bootstrapped administrator email).
2. **Prevent Self-Assigned Roles**: Students (`@std.afahc.ro`) may only create `/users/{uid}` with `role == 'student'` and may never modify `role`, `uid`, `email`, or `createdAt`.
3. **Request Ownership & Integrity**: A student can only create `/requests/{requestId}` with `studentId == request.auth.uid`, initial `status == 'in_asteptare'`, and `createdAt == request.time`. Students cannot approve, reject, or read other students' requests.
4. **Terminal State Locking**: Once a request reaches `'aprobata'` or `'respinsa'`, non-secretary callers cannot modify it; only `isSecretary()` may transition request states and assign `registrationNumber`, `issuedAt`, and `verificationCode`.
5. **PII Isolation**: `/users` and `/requests` never allow blanket `isSignedIn()` reads. Public QR verification reads ONLY `/public_verifications/{code}` via single-document `get` (no `list` scraping).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated `get` or `list` on `/requests` or `/users`.
2. External `@gmail.com` non-admin user creating `/users/{uid}` or `/requests/{id}`.
3. Unverified email (`email_verified: false`) attempting any write.
4. Student creating `/users/{uid}` with `role: 'secretary'` (privilege escalation).
5. Student updating own `/users/{uid}` to set `role: 'secretary'` or changing `email`.
6. Student creating `/requests/{id}` with `studentId` belonging to another user.
7. Student creating `/requests/{id}` with `status: 'aprobata'` (state shortcutting).
8. Student updating own `/requests/{id}` to set `status: 'aprobata'` or `registrationNumber`.
9. Student reading (`get` / `list`) `/requests` without `where('studentId', '==', uid)` or reading another student's request.
10. Payload with ghost/shadow field (`isAdmin: true`, `extraField: 'x'`) on `create` or `update`.
11. Resource poisoning: document ID > 128 chars or containing invalid characters (`../foo`), or string field exceeding `maxLength`.
12. Unauthenticated `list` query on `/public_verifications` attempting to scrape issued certificates.
