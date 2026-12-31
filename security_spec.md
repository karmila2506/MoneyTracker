# Security Specification — MyMoney Tracker

## 1. Data Invariants
1. Setiap dokumen `UserProfile` (`/users/{userId}`) hanya dapat dibaca dan diubah oleh pemilik akun terverifikasi (`request.auth.uid == userId` dan `email_verified == true`).
2. Setiap dokumen `Transaction` (`/users/{userId}/transactions/{transactionId}`) dan `Budget` (`/users/{userId}/budgets/{budgetId}`) wajib memiliki `ownerId == request.auth.uid` dan induk `/users/{userId}` yang sudah ada (`exists()`).
3. `amount` pada transaksi wajib berupa angka positif (`> 0` dan `<= 1_000_000_000_000`). `limit` pada anggaran wajib `>= 0`.
4. `ownerId` dan `createdAt` bersifat immutable setelah dibuat. `updatedAt` wajib sama dengan `request.time`.
5. Tidak ada field bayangan (shadow fields) yang diizinkan di luar skema `firebase-blueprint.json`.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read on `/users/{uid}/transactions`
2. Cross-user read on `/users/{otherUid}/transactions/{txId}`
3. Cross-user list query without matching `ownerId`
4. Spoofed `ownerId` on transaction create (`ownerId: "victim"`)
5. Negative transaction `amount` (`amount: -50000`)
6. Zero transaction `amount` (`amount: 0`)
7. Shadow field injection on update (`{ isAdmin: true }`)
8. Unverified email write (`email_verified: false`)
9. Forged client `createdAt` timestamp on create
10. Modifying immutable `ownerId` on update
11. Oversized `title` (`> 120` chars) or `note` (`> 500` chars)
12. Invalid `transactionId` path variable with special characters / length `> 128`
