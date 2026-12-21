import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const field = 'min-w-0 w-full rounded-lg border border-[#004502]/20 bg-white px-3 text-base sm:text-sm text-[#004502] outline-none transition-shadow placeholder:text-gray-400 focus-visible:ring-2 focus-visible:ring-[#004502]/30 disabled:opacity-50';

export function Input({ className, type, ...props }: ComponentProps<'input'>) {
    return <input data-slot="input" type={type} className={cn(field, 'h-11', type === 'file' && 'p-1 text-sm file:mr-2 file:rounded-md file:bg-[#eef4ef] file:px-3 file:py-2 file:font-medium', className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
    return <select className={cn(field, 'h-11', className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
    return <textarea className={cn(field, 'h-40 py-2', className)} {...props} />;
}
