// ─── English Translations ───

export interface Translations {
    common: {
        cancel: string;
        back: string;
        save: string;
        copy: string;
        copied: string;
        loading: string;
        loadingIdentity: string;
        confirmTitle: string;
        confirm: string;
        you: string;
        creator: string;
        active: string;
        settledUp: string;
        youOwe: string;
        youAreOwed: string;
        members: string;
        member: string;
    };
    onboarding: {
        tagline: string;
        taglineSub: string;
        featureEncrypted: string;
        featureDevice: string;
        featureNoAccount: string;
        getStarted: string;
        whatsYourName: string;
        nameSubtitle: string;
        namePlaceholder: string;
        createIdentityFailed: string;
        createIdentity: string;
        keyHint: string;
        generatingTitle: string;
        generatingSub: string;
        fileImportTitle: string;
        fileImportSubtitle: string;
        identityFileLabel: string;
    };
    dashboard: {
        title: string;
        returnHint: string;
        inviteHint: string;
        joinGroup: string;
        newGroup: string;
        noGroupsTitle: string;
        noGroupsText: string;
        createGroup: string;
        viewDetails: string;
    };
    createGroup: {
        title: string;
        subtitle: string;
        nameLabel: string;
        namePlaceholder: string;
        currencyLabel: string;
        creating: string;
        createButton: string;
    };
    joinGroup: {
        title: string;
        subtitle: string;
        inviteLabel: string;
        invitePlaceholder: string;
        nameLabel: string;
        namePlaceholder: string;
        syncing: string;
        joining: string;
        joinButton: string;
        waitingForMember: string;
        missingInviteKey: string;
        invalidInvite: string;
        unsupportedInviteVersion: string;
        loadInvite: string;
        invitedAs: string;
        chooseParticipant: string;
        chooseParticipantPlaceholder: string;
        inviteConsumed: string;
        inviteRevoked: string;
        participantUnavailable: string;
        noOpenSlots: string;
        deviceRevoked: string;
        joinFailed: string;
        copyFailed: string;
        copied: string;
        currentIdentity: string;
        identityHint: string;
        alreadyMember: string;
        openGroup: string;
        joinedTitle: string;
        understood: string;
    };
    groupDetail: {
        loadFailed: string;
        addParticipantFailed: string;
        backToGroups: string;
        invite: string;
        addExpense: string;
        inviteLinkTitle: string;
        membersTitle: string;
        balancesTitle: string;
        allSettled: string;
        expensesTitle: string;
        noExpenses: string;
        expenseTotal: string;
        expenseOrder: string;
        newestFirst: string;
        oldestFirst: string;
        groupByPayer: string;
        paidBy: string;
        confirmSettleUp: string;
        markAsPaid: string;
        settlementDescription: string;
        deleteGroup: string;
        confirmDelete: string;
        accessDeniedTitle: string;
        accessDeniedText: string;
        waitingForMemberTitle: string;
        waitingForMemberText: string;
        addParticipant: string;
        participantNamePlaceholder: string;
        createInviteForParticipant: string;
        replaceInviteForParticipant: string;
        copyInvite: string;
        voidExpense: string;
        voidExpenseReason: string;
        confirmVoidExpense: string;
        editExpense: string;
        disabledBalance: string;
        invitePayer: string;
        openBalance: string;
        payerMustSettle: string;
        settling: string;
        renameParticipant: string;
        saveParticipantName: string;
        disableParticipant: string;
        resetParticipant: string;
        confirmDisableParticipant: string;
        confirmResetParticipant: string;
        createGenericInvite: string;
        revokeOpenInvites: string;
        openInviteGroupFull: string;
        revokeOpenInvitesFailed: string;
        genericInviteHelp: string;
        confirmReplaceInvite: string;
        confirmRevokeOpenInvites: string;
        inviteFailed: string;
        participantClaimed: string;
        participantUnclaimed: string;
        settlementFailed: string;
        renameParticipantFailed: string;
        disableParticipantFailed: string;
        resetParticipantFailed: string;
    };
    addExpense: {
        backTo: string;
        title: string;
        descriptionLabel: string;
        descriptionPlaceholder: string;
        amountLabel: string;
        currencyLabel: string;
        paidByLabel: string;
        splitLabel: string;
        equal: string;
        custom: string;
        eligible: string;
        excluded: string;
        customSplitHelp: string;
        splitEqually: string;
        perPerson: string;
        splitMismatch: (splitTotal: string, amount: string) => string;
        invalidAmount: string;
        invalidLedger: string;
        adding: string;
        addButton: string;
        saving: string;
        saveButton: string;
        correctionReason: string;
    };
    pwa: {
        title: string;
        installedTitle: string;
        installNow: string;
        installBenefits: string;
        launchInstalled: string;
        iosInstall: string;
        androidInstall: string;
        installFirst: string;
        transferExistingIdentity: string;
        existingIdentityHint: string;
        inviteCopyHint: string;
        embeddedTitle: string;
        embeddedHint: string;
        openInSafari: string;
        openInChrome: string;
        safariSteps: string;
        chromeSteps: string;
        pasteInvite: string;
        continueHere: string;
        storageTitle: string;
        installedContext: string;
        browserContext: string;
        storageOpenFailed: string;
        reload: string;
        checking: string;
        persistent: string;
        bestEffort: string;
        unavailable: string;
        requestPersistence: string;
        backupHint: string;
    };
    settings: {
        title: string;
        subtitle: string;
        identityTitle: string;
        displayNameLabel: string;
        rootKeyLabel: string;
        deviceTitle: string;
        transferTitle: string;
        transferDescription: string;
        exportButton: string;
        importButton: string;
        passwordPrompt: string;
        passwordMinLength: string;
        exporting: string;
        importing: string;
        exportSuccess: string;
        importSuccess: string;
        renameSuccess: string;
        importWarning: string;
        importError: string;
        accessOnlyBackup: string;
        recoveryGuide: string;
        wrongPassword: string;
        authorizedDevices: string;
        unknownDevice: string;
        thisDevice: string;
        revoke: string;
        confirmRevoke: string;
        deviceRevoked: string;
        deviceRevokedLabel: string;
        revokeFailed: string;
        exportFailed: string;
        renameFailed: string;
        groupAccessCount: (count: number) => string;
        securityTitle: string;
        securityIdentity: (algorithm: string) => string;
        signingUpgradeDescription: string;
        signingUpgradeButton: string;
        signingUpgradeSuccess: string;
        signingUpgradeFailed: string;
        securitySigned: string;
        securityRelay: string;
        languageTitle: string;
        languageTemporary: string;
        relayTitle: string;
        relayDescription: string;
        relayUrlLabel: string;
        relaySaved: string;
        relayTemporary: string;
        relayInvalid: string;
        dangerZone: string;
        dangerZoneDesc: string;
        deleteAccount: string;
        deleteConfirm: string;
    };
    nav: {
        groups: string;
    };
    connection: {
        offline: string;
        relayUnavailable: string;
    };
    footer: {
        impressum: string;
        privacy: string;
    };
}

const en: Translations = {
    common: {
        cancel: 'Cancel',
        back: 'Back',
        save: 'Save',
        copy: 'Copy to Clipboard',
        copied: '✓ Copied!',
        loading: 'Loading…',
        loadingIdentity: 'Loading secure identity storage…',
        confirmTitle: 'Please confirm',
        confirm: 'Confirm',
        you: 'you',
        creator: 'Creator',
        active: 'Active',
        settledUp: 'settled up',
        youOwe: 'you owe',
        youAreOwed: 'you are owed',
        members: 'members',
        member: 'member',
    },
    onboarding: {
        tagline: 'Split expenses with friends.',
        taglineSub: 'Cryptographically secure. Offline-first. Private.',
        featureEncrypted: 'End-to-end encrypted',
        featureDevice: 'Works on any device',
        featureNoAccount: 'No account required',
        getStarted: 'Get Started',
        whatsYourName: "What's your name?",
        nameSubtitle: 'This is how other group members will see you.',
        namePlaceholder: 'Enter your display name',
        createIdentityFailed: 'Could not create your identity. Check that your browser can save local data and try again.',
        createIdentity: 'Create Identity',
        keyHint: '🔑 A unique cryptographic identity will be generated on your device. No passwords, no accounts.',
        generatingTitle: 'Generating your identity…',
        generatingSub: 'Creating cryptographic keys on your device',
        fileImportTitle: 'Import your identity',
        fileImportSubtitle: 'Select an encrypted Fair Money identity file and enter its password.',
        identityFileLabel: 'Encrypted identity file',
    },
    dashboard: {
        title: 'Your Groups',
        returnHint: 'You can always find all groups for your current identity at',
        inviteHint: 'An invitation is only needed the first time you join a group. Afterwards, open the home page or the app icon.',
        joinGroup: 'Join Group',
        newGroup: 'New Group',
        noGroupsTitle: 'No groups yet',
        noGroupsText: 'Create a new group or join an existing one to start tracking shared expenses.',
        createGroup: 'Create Group',
        viewDetails: 'View details',
    },
    createGroup: {
        title: 'Create Group',
        subtitle: 'Start a new expense-sharing group',
        nameLabel: 'Group Name',
        namePlaceholder: 'e.g., Summer Trip 2026',
        currencyLabel: 'Currency',
        creating: 'Creating…',
        createButton: 'Create Group',
    },
    joinGroup: {
        title: 'Join Group',
        subtitle: 'Paste an invite link from a group member',
        inviteLabel: 'Invite Link',
        invitePlaceholder: 'Paste invite link here',
        nameLabel: 'Your Display Name',
        namePlaceholder: 'How others will see you',
        joining: 'Joining…',
        syncing: 'Syncing group data…',
        joinButton: 'Join Group',
        waitingForMember: 'This relay does not currently have the group history. Ask another group member with this group on their device to come online, then try again.',
        missingInviteKey: 'The invite link is missing its decryption key. Copy the complete original link from the message and paste it here.',
        invalidInvite: 'The invite link could not be verified. Paste the complete original link or ask the sender for a new invitation.',
        unsupportedInviteVersion: 'This invitation requires a newer version of Fair Money. Update or reload the app and try again.',
        loadInvite: 'Load invite',
        invitedAs: 'You were invited as',
        chooseParticipant: 'Choose your participant identity',
        chooseParticipantPlaceholder: 'Select a participant',
        inviteConsumed: 'This single-use invitation has already been used. If you have already joined, open Fair Money with your original identity or import its backup. Otherwise, ask the sender for a new link.',
        inviteRevoked: 'The sender revoked or replaced this invitation. Ask for the latest link.',
        participantUnavailable: 'The participant slot is no longer available for this invitation. If you already joined, use your original identity. Otherwise, ask the creator for a new invitation.',
        noOpenSlots: 'There are no eligible free participant slots at the moment. Ask the group creator to add your spot or issue a new invitation for a reassigned slot. If you already joined, use your original identity.',
        deviceRevoked: 'This device was revoked. Import your identity on an authorized device.',
        joinFailed: 'The group could not be joined right now. Check your connection and load the invitation again.',
        copyFailed: 'Could not copy the link. Copy the full text manually.',
        copied: 'Link copied',
        currentIdentity: 'Current identity',
        identityHint: 'Already using Fair Money elsewhere? Import the identity from your usual app or browser before joining.',
        alreadyMember: 'You already belong to this group as',
        openGroup: 'Open group',
        joinedTitle: 'You are a member of this group!',
        understood: 'Got it',
    },
    groupDetail: {
        loadFailed: 'Could not load the group. Reload Fair Money and try again.',
        addParticipantFailed: 'Could not add the participant. Please try again.',
        backToGroups: 'Groups',
        invite: 'Invite',
        addExpense: 'Add expense',
        inviteLinkTitle: 'Invite Link',
        membersTitle: 'Members',
        balancesTitle: 'Balances',
        allSettled: 'All settled up',
        expensesTitle: 'Expenses',
        noExpenses: 'No expenses yet. Add one to get started!',
        expenseTotal: 'Total spent',
        expenseOrder: 'View',
        newestFirst: 'Newest first',
        oldestFirst: 'Oldest first',
        groupByPayer: 'Group by payer',
        paidBy: 'Paid by',
        confirmSettleUp: 'Are you sure you want to mark this as paid?',
        markAsPaid: 'Mark as Paid',
        settlementDescription: 'Settlement',
        deleteGroup: 'Delete Group',
        confirmDelete: 'Are you sure you want to delete this group? This cannot be undone.',
        accessDeniedTitle: 'Access Denied',
        accessDeniedText: 'You are not a member of this group or the group does not exist locally.',
        waitingForMemberTitle: 'Waiting for group history',
        waitingForMemberText: 'Another group member who has the missing history needs to come online. Your existing local data remains available.',
        addParticipant: 'Add participant',
        participantNamePlaceholder: 'Participant name',
        createInviteForParticipant: 'Create invite',
        replaceInviteForParticipant: 'Replace invite',
        copyInvite: 'Copy invite',
        voidExpense: 'Remove',
        voidExpenseReason: 'Expense removed',
        confirmVoidExpense: 'Remove this expense? The signed history remains available for audit.',
        editExpense: 'Edit expense',
        disabledBalance: 'Payment blocked because a participant is disabled. Check the original expenses.',
        invitePayer: 'The group creator needs to invite the payer. They can record the payment after joining.',
        openBalance: 'Settle all balances before disabling this participant.',
        payerMustSettle: 'The paying participant must record this payment.',
        settling: 'Recording…',
        renameParticipant: 'Rename',
        saveParticipantName: 'Save name',
        disableParticipant: 'Disable',
        resetParticipant: 'Reassign lost identity',
        confirmDisableParticipant: 'Disable this participant? Existing expenses remain in the history, but the participant cannot be used for new expenses.',
        confirmResetParticipant: 'Reset this claimed participant identity? This does not recover its key. It removes the current identity binding and allows a new person or device to claim the same participant and balances.',
        createGenericInvite: 'Create open group invite',
        revokeOpenInvites: 'Revoke all open invites',
        openInviteGroupFull: 'All participant slots are currently claimed. Existing open invitations can be used again for newly added slots until you revoke them.',
        revokeOpenInvitesFailed: 'Could not revoke all open invitations. Reload the group and try again.',
        genericInviteHelp: 'Share one open invitation with your group chat. Each new identity can claim one available participant slot. The link stays valid until revoked and also works for newly added slots. Share it with the intended group only.',
        confirmReplaceInvite: 'Replace this invitation? All earlier links for this participant will stop working.',
        confirmRevokeOpenInvites: 'Revoke all outstanding open invitations? The shared links will stop authorizing new claims.',
        inviteFailed: 'Could not create the invitation. Reload the group and try again.',
        participantClaimed: 'Joined',
        participantUnclaimed: 'Not joined',
        settlementFailed: 'Payment failed. Check current balances and device permissions.',
        renameParticipantFailed: 'Unable to rename participant',
        disableParticipantFailed: 'Unable to disable participant',
        resetParticipantFailed: 'Unable to reset participant identity',
    },
    addExpense: {
        backTo: 'Back to',
        title: 'Add Expense',
        descriptionLabel: 'Description',
        descriptionPlaceholder: "e.g., Dinner at Luigi's",
        amountLabel: 'Amount',
        currencyLabel: 'Currency',
        paidByLabel: 'Paid by',
        splitLabel: 'Split',
        equal: 'Equal',
        custom: 'Custom',
        eligible: 'Included',
        excluded: 'Excluded',
        customSplitHelp: 'Click a participant to include or exclude them. The remaining amount is split equally among shares you haven’t edited.',
        splitEqually: 'Split equally:',
        perPerson: 'per person',
        splitMismatch: (splitTotal: string, amount: string) =>
            `Split total (${splitTotal}) doesn't match amount (${amount})`,
        invalidAmount: 'Please enter a valid amount',
        invalidLedger: 'Invalid ledger state',
        adding: 'Adding…',
        addButton: 'Add Expense',
        saving: 'Saving…',
        saveButton: 'Save changes',
        correctionReason: 'Expense edited',
    },
    pwa: {
        title: 'Install Fair Money — recommended',
        installedTitle: 'Fair Money is installed',
        installNow: 'Install now',
        installBenefits: 'Open Fair Money from your Home Screen, even offline.',
        launchInstalled: 'Open Fair Money using its new app icon.',
        iosInstall: 'Open Fair Money in Safari. Tap Share, then Add to Home Screen. Enable Open as Web App if offered.',
        androidInstall: 'On Android, open your browser menu and choose Install app or Add to Home screen if available.',
        installFirst: 'We recommend installing first and then creating or importing your identity in the app.',
        transferExistingIdentity: 'Export your identity and groups under Account Transfer in Settings. If your groups are missing in the app, import the encrypted backup there.',
        existingIdentityHint: 'Used Fair Money before? Open your usual app or import your encrypted identity and group export to continue with the same identity.',
        inviteCopyHint: 'Messenger browsers can have separate storage. Copy the full link and paste it into Join Group where you normally use Fair Money.',
        embeddedTitle: 'Open in your usual browser',
        embeddedHint: 'This browser may be part of another app. Your groups and identity may only be available here.',
        openInSafari: 'How to open Fair Money in Safari',
        openInChrome: 'How to open Fair Money in Chrome',
        safariSteps: 'Tap Share or open the menu and choose Open in Safari. If that option is missing, copy the link and paste it into the Safari address bar.',
        chromeSteps: 'Open the three-dot menu and choose Open in browser. If that option is missing, copy the link and paste it into the Chrome address bar.',
        pasteInvite: 'Already using the installed app? Paste the link into Join Group there.',
        continueHere: 'Continue here anyway',
        storageTitle: 'Local storage',
        installedContext: 'You are using the installed Fair Money web app.',
        browserContext: 'You are using Fair Money in a browser tab or embedded browser.',
        storageOpenFailed: 'Fair Money cannot access local storage here. Open the link in your usual browser or reload the app.',
        reload: 'Reload app',
        checking: 'Checking storage protection…',
        persistent: 'Persistent storage granted by this browser.',
        bestEffort: 'The browser has not granted persistent storage. It may remove local data to free space.',
        unavailable: 'This browser could not confirm persistent storage.',
        requestPersistence: 'Request persistent storage',
        backupHint: 'Keep an encrypted identity and group export. Removing the app, clearing site data or losing the device can remove your local keys.',
    },
    settings: {
        title: 'Settings',
        subtitle: 'Your identity and devices',
        identityTitle: 'Identity',
        displayNameLabel: 'Display Name',
        rootKeyLabel: 'Root Public Key',
        deviceTitle: 'This Device',
        transferTitle: 'Account Transfer',
        transferDescription: 'Copy your identity and all current groups to another browser or device. Both devices can edit and sync. New groups are shared automatically when the devices synchronize.',
        exportButton: 'Export identity and groups',
        importButton: 'Import identity and groups',
        passwordPrompt: 'Enter a password to protect the export:',
        passwordMinLength: 'Password must be at least 6 characters',
        exporting: 'Encrypting…',
        importing: 'Decrypting…',
        exportSuccess: 'Identity exported successfully!',
        importSuccess: 'Identity imported successfully',
        renameSuccess: 'Name updated successfully!',
        importWarning: 'This will replace your current identity. Make sure you have a backup.',
        importError: 'Failed to import identity',
        accessOnlyBackup: 'This older backup has no group history. Export again from a device that still shows your expenses.',
        recoveryGuide: 'Recover an older identity export',
        wrongPassword: 'Wrong password',
        authorizedDevices: 'Authorized Devices',
        unknownDevice: 'Unknown Device',
        thisDevice: 'This Device',
        revoke: 'Revoke',
        confirmRevoke: 'Revoke this device for this identity? After synchronization it can no longer make changes or automatically receive new groups. Copies of data already downloaded remain on the device.',
        deviceRevoked: 'Revocation saved. Other devices apply it when they next synchronize.',
        deviceRevokedLabel: 'Revoked',
        revokeFailed: 'Failed to revoke device',
        exportFailed: 'Failed to export identity',
        renameFailed: 'Failed to update name',
        groupAccessCount: (count: number) => `${count} ${count === 1 ? 'group' : 'groups'}`,
        securityTitle: 'Security',
        securityIdentity: (algorithm: string) => `${algorithm} cryptographic identity`,
        signingUpgradeDescription: 'Upgrade this device to ML-DSA-65 and revoke its previous device key. Your existing root identity, groups and history are retained.',
        signingUpgradeButton: 'Upgrade device signing key',
        signingUpgradeSuccess: 'Device signing key upgraded. Other devices will receive the revocation when they synchronize.',
        signingUpgradeFailed: 'The device signing key could not be upgraded.',
        securitySigned: 'Signed, tamper-evident operation history',
        securityRelay: 'Disposable encrypted relays; complete history remains on member devices',
        languageTitle: 'Language',
        languageTemporary: 'The language applies until you reload. This browser could not save your preference.',
        relayTitle: 'Relay server',
        relayDescription: 'New groups use this relay for encrypted synchronization. Existing groups keep the relay contained in their group access data.',
        relayUrlLabel: 'WebSocket relay URL',
        relaySaved: 'Relay preference saved',
        relayTemporary: 'New groups will use this relay until you reload. This browser could not save your preference.',
        relayInvalid: 'Enter a valid secure relay URL, for example wss://relay.example.org/ws',
        dangerZone: 'Danger Zone',
        dangerZoneDesc: 'Irreversibly delete your account, keys, and local data from this device. You will lose access to all groups unless you have a backup.',
        deleteAccount: 'Delete Account',
        deleteConfirm: 'Are you absolutely sure? This will delete all your local keys and data irreversibly.',
    },
    nav: {
        groups: 'Groups',
    },
    connection: {
        offline: 'You are offline. Changes remain saved on this device and will synchronize when a connection returns.',
        relayUnavailable: 'The relay server is unavailable. You can keep working locally, but synchronization and invitations may not work until it reconnects.',
    },
    footer: {
        impressum: 'Legal Notice',
        privacy: 'Privacy Policy',
    },
};

export default en;
