import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { useApiProcessing } from '@/lib/api';

const buttonVariants = cva(
  'relative overflow-hidden inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-semibold ring-offset-background transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.96] hover:-translate-y-[1px]',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 hover:shadow-lg',
        destructive:
          'bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90 hover:shadow-lg',
        outline:
          'border-2 border-slate-200 bg-background hover:bg-slate-50 hover:text-accent-foreground hover:border-primary/40 hover:shadow-md',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary/80 hover:shadow-md',
        ghost: 'hover:bg-slate-100 hover:text-accent-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
        gradient:
          'bg-gradient-to-r from-indigo-400 to-purple-400 text-white shadow-sm hover:shadow-lg hover:opacity-95',
        success:
          'bg-emerald-500 text-white shadow-sm hover:bg-emerald-600 hover:shadow-lg',
        warning:
          'bg-amber-400 text-white shadow-sm hover:bg-amber-500 hover:shadow-lg',
      },
      size: {
        default: 'h-10 px-5 py-2',
        sm: 'h-9 rounded-lg px-4 text-xs',
        lg: 'h-11 rounded-xl px-6 text-base',
        xl: 'h-12 rounded-xl px-8 text-lg',
        icon: 'h-10 w-10 rounded-lg',
        'icon-sm': 'h-8 w-8 rounded-lg',
        'icon-lg': 'h-12 w-12 rounded-xl',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  ripple?: boolean;
  disableOnApiProcessing?: boolean;
}

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      ripple = true,
      disableOnApiProcessing = true,
      disabled,
      children,
      onClick,
      ...props
    },
    ref,
  ) => {
    const isApiProcessing = useApiProcessing();
    const isDisabled = Boolean(
      disabled || (disableOnApiProcessing && isApiProcessing),
    );
    const [ripples, setRipples] = React.useState<Ripple[]>([]);
    const internalRef = React.useRef<HTMLButtonElement>(null);
    React.useImperativeHandle(
      ref,
      () => internalRef.current as HTMLButtonElement,
    );

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (ripple && internalRef.current) {
        const rect = internalRef.current.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height) * 2;
        const x = e.clientX - rect.left - size / 2;
        const y = e.clientY - rect.top - size / 2;
        const id = Date.now();
        setRipples((prev) => [...prev, { id, x, y, size }]);
        setTimeout(
          () => setRipples((prev) => prev.filter((r) => r.id !== id)),
          700,
        );
      }
      onClick?.(e);
    };

    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(
          buttonVariants({ variant, size, className }),
          isDisabled && 'pointer-events-none opacity-50',
        )}
        ref={internalRef}
        onClick={handleClick}
        disabled={isDisabled}
        aria-disabled={isDisabled || undefined}
        {...props}
      >
        {children}
        {!asChild &&
          ripples.map((r) => (
            <span
              key={r.id}
              className="pointer-events-none absolute rounded-full bg-white/40 animate-ripple"
              style={{ left: r.x, top: r.y, width: r.size, height: r.size }}
            />
          ))}
      </Comp>
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
