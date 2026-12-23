# Identity backup and restore

Use **Settings → Account Transfer → Export identity and groups** to create a password-encrypted snapshot. It contains the identity, access credentials, directory records and locally retained signed group histories. Store the file and password safely. A member must synchronize any missing group history before export.

Import the file on another device or in a separate browser profile. Import replaces that profile’s identity and groups. The app validates the snapshot before replacing existing data and enrolls a fresh device. Both devices can synchronize afterward.

The January 2027 protocol cut retires earlier backup formats. New backups use authenticated password envelope version 4 and snapshot version 4. Earlier backups can be kept for the prior release as an archive. Export group statements as CSV before the cut for a readable record.
