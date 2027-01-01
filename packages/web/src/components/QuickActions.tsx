import { useEffect, useRef, useState } from 'react';
import { useMatch, useNavigate } from 'react-router-dom';
import { Command, defaultFilter } from 'cmdk';
import { Archive, Folder, LogIn, Plus, ReceiptText, Search, Settings, Settings2, UsersRound, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { onQuickActions } from '../platform/BrowserShortcuts';
import { Drawer, DrawerClose, DrawerContent, DrawerTitle, DrawerTrigger } from './ui/drawer';

const item = 'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium data-[selected=true]:bg-limewash [&_svg]:size-4 [&_svg]:shrink-0';

export default function QuickActions() {
    const { groups } = useApp();
    const { t } = useI18n();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const close = useRef<HTMLButtonElement>(null);
    const match = useMatch('/group/:id/*');
    const current = groups.find(group => group.groupId === match?.params.id);
    useEffect(() => onQuickActions(() => setOpen(value => !value)), []);

    const actions = [
        ...(current && !current.waitingForHistory ? [
            { path: `/group/${current.groupId}/expense`, icon: ReceiptText, label: t.groupDetail.addExpense },
            { path: `/group/${current.groupId}/manage`, icon: Settings2, label: t.groupDetail.manage },
        ] : []),
        { path: '/create-group', icon: Plus, label: t.dashboard.newGroup },
        { path: '/join', icon: LogIn, label: t.dashboard.joinGroup },
        { path: '/dashboard', icon: UsersRound, label: t.dashboard.title },
        { path: '/settings', icon: Settings, label: t.settings.title },
    ];
    function go(path: string) {
        setOpen(false);
        navigate(path);
    }

    return (
        <Drawer open={open} onOpenChange={setOpen}>
            <DrawerTrigger aria-label={t.nav.actions} aria-keyshortcuts="Control+k Meta+k"
                className="flex h-10 items-center gap-2 rounded-lg bg-sage px-3 text-sm text-ink hover:bg-limewash">
                <Search className="size-4" />
                <span className="hidden xl:inline">{t.nav.actions}</span>
                <kbd className="hidden rounded border border-rule bg-surface px-1 text-xs md:inline">⌘ / Ctrl K</kbd>
            </DrawerTrigger>
            <DrawerContent initialFocus={type => type === 'touch' ? close.current : input.current}>
                <DrawerTitle className="sr-only">{t.nav.actions}</DrawerTitle>
                {/* Group IDs distinguish duplicate names. Search visible labels only. */}
                <Command label={t.nav.search} loop
                    filter={(value, search, keywords) => defaultFilter(keywords?.[0] ?? value, search)}>
                    <div className="flex items-center gap-3 border-b border-rule px-4 pb-2 sm:pt-2">
                        <Search className="size-5 text-pine" />
                        <Command.Input ref={input} autoComplete="off" placeholder={t.nav.search} className="h-11 min-w-0 flex-1 outline-none placeholder:text-muted" />
                        <DrawerClose ref={close} className="grid size-11 place-items-center rounded-lg hover:bg-sage" aria-label={t.nav.close}>
                            <X className="size-5" />
                        </DrawerClose>
                    </div>
                    <Command.List className="h-[min(55dvh,26rem)] overflow-y-auto overscroll-contain p-2 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-pine">
                        <Command.Empty className="p-5 text-center text-sm text-muted">{t.nav.empty}</Command.Empty>
                        <Command.Group heading={t.nav.actions}>
                            {actions.map(({ label, icon: Icon, path }) => (
                                <Command.Item key={path} value={label} onSelect={() => go(path)} className={item}>
                                    <Icon />{label}
                                </Command.Item>
                            ))}
                        </Command.Group>
                        {groups.length > 0 && <Command.Group heading={t.nav.groups}>
                            {groups.map(group => (
                                <Command.Item key={group.groupId} value={group.groupId} keywords={[group.name]}
                                    onSelect={() => go(`/group/${group.groupId}`)} className={item}>
                                    {group.archived ? <Archive /> : <Folder />}
                                    <span className="truncate">{group.name}</span>
                                    {group.archived && <span className="ml-auto text-xs text-muted">{t.dashboard.archived}</span>}
                                </Command.Item>
                            ))}
                        </Command.Group>}
                    </Command.List>
                </Command>
            </DrawerContent>
        </Drawer>
    );
}
