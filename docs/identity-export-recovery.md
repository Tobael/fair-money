# Recover an older identity export

**If you can still see your expenses**, open **Settings**, find **Account Transfer** and select **Export identity and groups**. This creates a current backup you can import directly, even offline.

**If you only have a file**, try importing it in a separate browser profile. Import replaces that profile’s identity and groups. If the app reports that the file has no group history, follow its recovery link or use the tool below. A wrong password or a damaged file can also prevent import.

## Recover missing history

1. From the repository root, use Node.js 24 LTS and run the following in a terminal.

   ```bash
   npm ci
   npm run recover:identity -- "/path/to/fair-money-identity.json"
   ```

2. Enter the original password at the hidden prompt. The tool recognizes a current backup and tells you to import it directly. For an older file, it asks each group’s relay for encrypted history and reports the result per group.
3. If at least one group was recovered, copy the new encrypted backup from the printed temporary path to a safe place. Import it in a separate browser profile using the same password if it has at least 12 characters, or the new password requested by the tool. Check every group and its latest expenses before switching profiles.

If history is missing, ask someone who still has it to come online and synchronize. Run the tool again with the original file. A malicious relay can delay, omit, replay or reorder ciphertext even though it cannot forge valid operations. A verified history can still be incomplete.

## What the tool checks

The tool decrypts locally, verifies signatures, the operation graph and permissions, and checks that the identity owns a participant slot. It keeps the original root identity, creates a new private directory and includes only recovered groups. Devices using a different directory can still sync groups they share. The tool leaves the original file and browser storage untouched and publishes no operations.

## What the numbers mean

| Field | Meaning |
|---|---|
| Outer `v: 2` | Historical password encryption format (PBKDF2-SHA-256, 100,000 iterations) |
| Outer `v: 3` | Current password encryption format (PBKDF2-SHA-256, 600,000 iterations and authenticated version context) |
| Encrypted content with `version: 3` | Current snapshot with identity, directory and group histories. The app reads and writes this format. |
| Encrypted content with `version: 2` | Older identity and group access without history. Only the recovery tool reads this format. |

The group protocol has its own version. You do not need to look up or change any number to restore a backup.
