import { Drawer as Primitive } from '@base-ui/react/drawer';
import type { ComponentProps } from 'react';

export const Drawer = Primitive.Root;
export const DrawerTrigger = Primitive.Trigger;
export const DrawerTitle = Primitive.Title;
export const DrawerClose = Primitive.Close;

export function DrawerContent({ children, ...props }: ComponentProps<typeof Primitive.Popup>) {
    return (
        <Primitive.Portal>
            <Primitive.Backdrop className="fixed inset-0 z-[90] bg-ink/40 motion-safe:transition-opacity data-starting-style:opacity-0 data-ending-style:opacity-0 supports-[-webkit-touch-callout:none]:absolute" />
            <Primitive.Viewport className="fixed inset-0 z-[91] flex items-end justify-center sm:items-center">
                <Primitive.Popup {...props} className="w-full max-w-lg translate-y-(--drawer-swipe-movement-y) rounded-t-3xl bg-surface pb-[env(safe-area-inset-bottom)] shadow-xl outline-none motion-safe:transition-[translate,opacity] motion-safe:duration-200 data-swiping:duration-0 data-ending-style:translate-y-full data-starting-style:translate-y-full sm:rounded-2xl sm:data-starting-style:translate-y-3 sm:data-ending-style:translate-y-3 sm:data-starting-style:opacity-0 sm:data-ending-style:opacity-0">
                    <div className="py-3 sm:hidden" aria-hidden="true"><div className="mx-auto h-1 w-12 rounded-full bg-rule" /></div>
                    <Primitive.Content>{children}</Primitive.Content>
                </Primitive.Popup>
            </Primitive.Viewport>
        </Primitive.Portal>
    );
}
