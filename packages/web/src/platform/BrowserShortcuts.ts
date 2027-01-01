export function onQuickActions(toggle: () => void) {
    function handle(event: KeyboardEvent) {
        if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey || event.shiftKey) return;
        if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
        if (document.querySelector('[role="alertdialog"]')) return;
        event.preventDefault();
        toggle();
    }
    document.addEventListener('keydown', handle);
    return () => document.removeEventListener('keydown', handle);
}
