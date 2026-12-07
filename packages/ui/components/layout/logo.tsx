'use client';

import { Sparkles } from 'lucide-react';
import Link from 'next/link';

interface LogoProps {
  className?: string;
  href?: string;
}

export function Logo({ className, href = '/' }: LogoProps) {
  return (
    href ? (
      <Link href={href} aria-label="MistriPe home" className={`flex items-center gap-2 text-foreground ${className ?? ''}`}>
        <Sparkles className="h-5 w-5 text-primary shrink-0" />
        <span className="text-lg font-semibold tracking-tight">MistriPe</span>
      </Link>
    ) : (
      <span className={`flex items-center gap-2 text-foreground ${className ?? ''}`}>
        <Sparkles className="h-5 w-5 text-primary shrink-0" />
        <span className="text-lg font-semibold tracking-tight">MistriPe</span>
      </span>
    )
  );
}
