import { useId, useRef, useState } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { useI18n } from '../i18n';
import { Input } from './ui/input';
import { Label } from './ui/label';

export function CategoryInput({ value, onChange, categories }: {
    value: string;
    onChange: (value: string) => void;
    categories: string[];
}) {
    const { locale, t } = useI18n();
    const list = useId();
    const input = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false);
    const [filter, setFilter] = useState('');
    const [active, setActive] = useState(-1);
    const query = filter.trim().toLocaleLowerCase(locale);
    const choices = categories.filter(category => category.toLocaleLowerCase(locale).includes(query));
    const create = !!query && !categories.some(category => category.toLocaleLowerCase(locale) === query);
    if (create) choices.unshift(filter.trim());

    function show() {
        setFilter('');
        setActive(-1);
        setOpen(true);
    }

    function choose(category: string) {
        onChange(category);
        setOpen(false);
        input.current?.focus();
    }

    return (
        <div className="relative min-w-0" onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}>
            <Label htmlFor="expense-category">{t.addExpense.category}</Label>
            <Input ref={input} id="expense-category" role="combobox" aria-expanded={open} aria-controls={list}
                aria-autocomplete="list" aria-activedescendant={open && active >= 0 ? list + '-' + active : undefined}
                autoComplete="off" className="pr-11" value={value} maxLength={100}
                placeholder={locale === 'de' ? 'Wählen oder eingeben' : 'Choose or type'}
                onFocus={show} onClick={() => { if (!open) show(); }}
                onChange={event => {
                    onChange(event.target.value);
                    setFilter(event.target.value);
                    setOpen(true);
                    setActive(-1);
                }}
                onKeyDown={event => {
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === 'Escape') setOpen(false);
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                        event.preventDefault();
                        if (!open) {
                            show();
                            setActive(event.key === 'ArrowDown' ? 0 : categories.length - 1);
                            return;
                        }
                        if (!choices.length) return;
                        const next = event.key === 'ArrowDown' ? active + 1 : active < 0 ? choices.length - 1 : active - 1;
                        const index = Math.max(0, Math.min(choices.length - 1, next));
                        setActive(index);
                        document.getElementById(list + '-' + index)?.scrollIntoView({ block: 'nearest' });
                    }
                    if (event.key === 'Enter' && open) {
                        event.preventDefault();
                        choose(choices[active] ?? value.trim());
                    }
                }} />
            <button type="button" className="absolute right-0 bottom-0 grid size-11 place-items-center text-muted"
                aria-label={locale === 'de' ? 'Kategorien anzeigen' : 'Show categories'} aria-expanded={open} onMouseDown={event => event.preventDefault()}
                onClick={() => {
                    input.current?.focus();
                    if (open) setOpen(false);
                    else show();
                }}>
                <ChevronDown className="size-4" />
            </button>
            {open && <ul id={list} role="listbox" aria-label={t.addExpense.category}
                className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-rule bg-white p-1 shadow-lg">
                {choices.map((choice, index) => (
                    <li key={choice} id={list + '-' + index} role="option" aria-selected={choice === value}
                        className={`cursor-pointer break-words rounded-md px-3 py-2 text-sm hover:bg-sage ${active === index ? 'bg-sage' : ''}`}
                        onMouseDown={event => event.preventDefault()} onClick={() => choose(choice)}>
                        {create && index === 0 && <><Plus className="mr-1 inline size-4" />{locale === 'de' ? 'Neu' : 'New'} · </>}
                        {choice}
                    </li>
                ))}
            </ul>}
        </div>
    );
}
