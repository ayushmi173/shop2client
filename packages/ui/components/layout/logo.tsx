'use client';

'use client';

import { Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface LogoProps {
  className?: string;
  href?: string;
}

/**
 * Brand lockup. Phones use the app-style primary tile from the mobile design;
 * from the desktop breakpoint up it becomes the plain web wordmark.
 */
export function Logo({ className, href = '/' }: LogoProps) {
  const router = useRouter();
  const content = (
    <>
      <span className="flex shrink-0 items-center justify-center text-primary">
        <Sparkles className="size-4" />
      </span>
      <span className="text-lg font-semibold tracking-tight">MistriPe</span>
    </>
  );

  return href ? (
    <Link
      href={href}
      onClick={() => router.push(href)}
      aria-label={
        href === '/admin' ? 'MistriPe admin console' : 'MistriPe home'
      }
      className={`flex items-center gap-2.5 text-foreground lg:gap-2 ${
        className ?? ''
      }`}
    >
      {content}
    </Link>
  ) : (
    <span
      className={`flex items-center gap-2.5 text-foreground lg:gap-2 ${
        className ?? ''
      }`}
    >
      {content}
    </span>
  );
}
