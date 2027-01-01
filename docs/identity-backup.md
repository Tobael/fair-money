# Identity backup and restore

Use **Settings → Identity transfer → Export identity and groups** to save an encrypted snapshot. The encrypted file can be up to 128 MiB. The password needs at least eight characters. The form shows how many are missing. Choose a long, unique passphrase for a file you plan to keep. The snapshot contains your identity, access credentials, directory records and locally retained signed group histories. Synchronize missing history before export.

Import the file on another device or in a separate browser profile. Import replaces that profile’s identity and groups. The app validates the snapshot before replacing existing data and enrolls a fresh device. Both devices can synchronize afterward.

You can also use a [one-time QR code](design/11-multi-device-sync.md) to transfer your identity to a phone. To start using protocol v3, create a new identity or import an existing v3 backup.

Backups use authenticated password envelope version 4 and snapshot version 4. For a readable statement, export your group as PDF or CSV.
