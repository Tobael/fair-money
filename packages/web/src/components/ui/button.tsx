import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
    'inline-flex text-center leading-snug [&_svg]:shrink-0 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine/75 disabled:pointer-events-none disabled:opacity-50',
    {
        variants: {
            variant: {
                default: 'bg-forest text-white hover:bg-ink',
                secondary: 'border border-rule bg-sage text-ink hover:border-pine hover:bg-limewash',
                ghost: 'text-muted hover:bg-sage hover:text-ink',
                destructive: 'bg-red-600 text-white hover:bg-red-700',
            },
            size: {
                default: 'min-h-11 px-4 py-2',
                sm: 'min-h-9 py-2 rounded-md px-3 text-xs',
                lg: 'min-h-12 py-2 px-6 text-base',
                icon: 'size-11 shrink-0',
            },
        },
        defaultVariants: { variant: 'default', size: 'default' },
    },
);

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
    asChild?: boolean;
}

function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
    const Component = asChild ? Slot : 'button';
    return <Component data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { Button };
