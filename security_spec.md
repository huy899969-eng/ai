# Security Specification & Dirty Dozen Payloads

## 1. Data Invariants
1. A `UserProfile` at `/users/{userId}` can only be read by `userId` itself or an `admin`. Non-admins cannot list `/users`, cannot create a profile with `role: 'admin'` or `isActive: false`, and cannot escalate their own `role` or modify `isActive`.
2. An `AdminRecord` at `/admins/{userId}` can only be created or deleted by an existing verified `admin` (including the bootstrapped admin `huy899969@gmail.com`).
3. A `Conversation` at `/conversations/{conversationId}` must always belong to an authenticated, email-verified user (`ownerId == request.auth.uid`), with `ownerId` and `createdAt` immutable after creation.
4. A `ChatMessage` at `/conversations/{conversationId}/messages/{messageId}` can only be read or created when the parent `/conversations/{conversationId}` document exists and its `ownerId == request.auth.uid` (or caller is an `admin`).
5. `AppSettings` at `/appSettings/global` is readable by verified signed-in users and writable strictly by `isAdmin()`.
6. Every document ID path variable must satisfy `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), and all timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Assigned Admin on Registration**: `POST /users/{uid}` with `{ role: "admin", ... }` by a regular user.
2. **Role Escalation Update**: `PATCH /users/{uid}` changing `role` from `"user"` to `"admin"` by the owner.
3. **Ghost Field Injection (Shadow Update)**: `PATCH /users/{uid}` adding `{ isVerifiedOverride: true }`.
4. **Cross-User PII Read**: `GET /users/{otherUid}` by a non-admin user.
5. **Unscoped Users List Scrape**: `LIST /users` by a non-admin user.
6. **Spoofed Unverified Email Admin**: Request with `email: "huy899969@gmail.com"` and `email_verified: false` writing to `/appSettings/global`.
7. **Orphan Message Write**: `CREATE /conversations/nonexistent_conv/messages/m1` where parent conversation does not exist.
8. **Cross-Tenant Message Injection**: `CREATE /conversations/{otherConv}/messages/m1` where parent `ownerId != request.auth.uid`.
9. **Immutable Owner Tampering**: `UPDATE /conversations/{convId}` attempting to change `ownerId` or `createdAt`.
10. **Forged Timestamp Backdating**: `CREATE /conversations/{convId}` with client-supplied `createdAt` not equal to `request.time`.
11. **Oversized ID Poisoning**: `CREATE /conversations/{2000-char-id}` violating `isValidId()`.
12. **Unbounded Array / Payload Exhaustion**: `CREATE /conversations/{convId}/messages/m1` with `sourceUrls` having 50 items (`> 10`) or `content` exceeding 32000 chars.
