# Security Specification — Frascos

## Data Invariants
1. **No Account Enumeration**: `list` on `/accounts` is always denied (`if false`).
2. **High-Entropy Keyed Path**: Account IDs must be valid 64-character lowercase SHA-256 hex hashes (`^[a-f0-9]{64}$`) computed client-side from a 16-character random recovery code (80 bits of entropy). Raw recovery codes are never stored in Firestore.
3. **Parent Gate**: Jars and transactions can only be read or written if the parent `/accounts/{codeHash}` document exists (or is created in the same batch for atomic onboarding).
4. **Strict Keys & Types**: Every create and update enforces `hasAll`, `hasOnly`, `affectedKeys().hasOnly(...)`, string length bounds, ID regex patterns, numeric bounds, and server timestamps (`request.time`).
5. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on create/update.
6. **Bounded Arrays**: `Transaction.allocations` is bounded to `size() <= 50` with first-element type/shape validation.
7. **Immutable Transactions**: Transactions are append-or-delete records; client updates to existing transactions are forbidden (`allow update: if false`).

## Dirty Dozen Malicious Payloads (Must Fail)
1. **Enumerate Accounts**: `list /accounts` → DENIED.
2. **Invalid Account Hash ID**: `get /accounts/admin` or `create /accounts/short-id` → DENIED.
3. **Ghost Shadow Field on Account**: `create /accounts/{hash}` with `{ username: "Diego", isAdmin: true, ... }` → DENIED.
4. **Oversized Username**: `create /accounts/{hash}` with 1,000-character `username` → DENIED.
5. **Client-Spoofed Timestamp**: `create /accounts/{hash}` with `createdAt: "2020-01-01T00:00:00Z"` → DENIED.
6. **Immutable `createdAt` Overwrite**: `update /accounts/{hash}` changing `createdAt` → DENIED.
7. **Orphaned Jar Write**: `create /accounts/{nonExistentHash}/jars/jar_1` → DENIED.
8. **Invalid Jar ID Poisoning**: `create /accounts/{hash}/jars/bad$id/path` → DENIED.
9. **Jar Percentage Out of Range**: `create /accounts/{hash}/jars/jar_1` with `percentage: 150` → DENIED.
10. **Invalid Jar Color Format**: `create /accounts/{hash}/jars/jar_1` with `color: "javascript:alert(1)"` → DENIED.
11. **Negative/Zero Transaction Amount**: `create /accounts/{hash}/transactions/tx_1` with `amount: -500` → DENIED.
12. **Unbounded Allocations Array / Transaction Tampering**: `create /accounts/{hash}/transactions/tx_1` with 51 allocations OR `update /accounts/{hash}/transactions/tx_1` → DENIED.

## Trade-off Transparency
Because the user explicitly requested passwordless username + generated recovery-code accounts accessible from any device without Google/email login, Firestore rules cannot require `request.auth != null`. Security depends on keeping the 80-bit recovery code private and hashing it with SHA-256 before using it as the document path. Users should treat their recovery code like a password.
