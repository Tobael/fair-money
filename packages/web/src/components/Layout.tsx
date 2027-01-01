import { Link, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';

import { BrandLogo } from './Logo';
import { Footer } from './Footer';
import { ConnectionStatus } from './ConnectionStatus';
import { Alert } from '@/components/ui/alert';
import { Settings, UsersRound } from 'lucide-react';
import { BrowserConnectivity } from '../platform/BrowserConnectivity';
import { LanguageSelect } from './LanguageSelect';

const QuickActions = lazy(() => import('./QuickActions'));

export function Layout({ children }: { children: ReactNode }) {
    const { isOnboarded, identity, persistenceWarning, syncStatus } = useApp();
    const { t } = useI18n();
    const location = useLocation();
    const connectivity = useMemo(() => new BrowserConnectivity(), []);
    const [online, setOnline] = useState(() => connectivity.isOnline());

    useEffect(() => connectivity.subscribe(setOnline), [connectivity]);

    const storageWarning = persistenceWarning ? (
        <Alert className="border-red-700/15 bg-red-50 text-red-950">
            {persistenceWarning}
        </Alert>
    ) : null;
    const relayUnavailable = syncStatus === 'incomplete' || syncStatus === 'disconnected' || syncStatus === 'reconnecting';
    const connectionWarning = !online || relayUnavailable ? (
        <Alert role="status">
            {!online ? t.connection.offline : syncStatus === 'incomplete' ? t.connection.incompleteWarning : t.connection.relayUnavailable}
        </Alert>
    ) : null;

    if (!isOnboarded) return <>{storageWarning}{children}</>;

    const isActive = (path: string) =>
        location.pathname === path || location.pathname.startsWith(path + '/');

    return (
        <div className="flex min-h-dvh flex-col">
            {storageWarning}
            {connectionWarning}
            <nav className="sticky top-0 z-50 border-b border-rule bg-surface/95 px-3 py-2 backdrop-blur sm:px-6">
                <div className="mx-auto flex max-w-6xl items-center justify-between gap-1 sm:gap-3">
                    <div className="flex items-center">
                        <Link to="/dashboard" aria-label="Fair Money" className="flex items-center gap-2 font-bold text-ink">
                            <BrandLogo size={32} />
                            <span className="hidden sm:inline">Fair Money</span>
                        </Link>
                        <div className="ml-1.5 flex sm:ml-3">
                            <ConnectionStatus online={online} />
                        </div>
                    </div>
                    <div className="flex items-center gap-1">
                        <Suspense fallback={<div className="w-10" />}><QuickActions key={location.key} /></Suspense>
                        <Link
                            to="/dashboard"
                            aria-label={t.nav.groups}
                            className={`flex h-11 items-center gap-2 rounded-lg px-3 sm:px-2.5 text-sm font-medium transition-colors ${isActive('/dashboard') ? 'bg-limewash text-ink' : 'text-muted hover:bg-sage'}`}
                        >
                            <UsersRound className="size-4" /><span className="hidden md:inline">{t.nav.groups}</span>
                        </Link>
                        <Link
                            to="/settings"
                            aria-label={t.settings.title}
                            title={identity?.displayName ?? t.settings.title}
                            className={`flex h-11 items-center gap-2 rounded-lg px-3 sm:px-2.5 text-sm font-medium transition-colors ${isActive('/settings') ? 'bg-limewash text-ink' : 'text-muted hover:bg-sage'}`}
                        >
                            <Settings className="size-4" /><span className="hidden max-w-48 truncate lg:inline">{identity?.displayName ?? t.settings.title}</span>
                        </Link>
                        <div className="hidden sm:block"><LanguageSelect /></div>
                    </div>
                </div>
            </nav >
            <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
            <Footer />
        </div >
    );
}
