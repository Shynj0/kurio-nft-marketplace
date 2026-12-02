import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ink disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-accent text-ink hover:bg-accent-text',
        outline: 'border border-accent bg-transparent font-medium text-cream hover:bg-accent/15',
        ghost: 'bg-transparent font-medium text-accent-text hover:bg-accent/15',
        surface: 'bg-surface text-cream hover:bg-line',
        link: 'h-auto bg-transparent p-0 font-medium text-accent-text underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-5 text-[15px]',
        sm: 'h-9 px-4 text-[14px]',
        lg: 'h-12 px-6 text-[16px]',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});
Button.displayName = 'Button';
export { buttonVariants };
