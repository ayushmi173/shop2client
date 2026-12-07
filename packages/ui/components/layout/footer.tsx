import Link from 'next/link';
import { Sparkles } from 'lucide-react';

const groups = [
  {
    title: 'Discover',
    links: [
      { label: 'Find a professional', href: '/workers' },
      { label: 'How it works', href: '/how-it-works' },
      { label: 'Become a pro', href: '/become-a-pro' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Sign in', href: '/auth' },
      { label: 'Create account', href: '/auth?mode=signup' },
      { label: 'My requests', href: '/requests' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'Support', href: '/support' },
      { label: 'Terms', href: '/terms' },
      { label: 'Privacy', href: '/privacy' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border bg-background">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-10 sm:px-8 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="flex flex-col gap-3">
          <Link href="/" className="flex items-center gap-2 text-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            <span className="text-lg font-semibold tracking-tight">MistriPe</span>
          </Link>
          <p className="max-w-xs text-sm text-muted-foreground">
            Trusted help, right at home. Book verified local professionals with confidence.
          </p>
        </div>

        {groups.map((group) => (
          <div key={group.title} className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold">{group.title}</h3>
            {group.links.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="text-sm text-muted-foreground transition-colors hover:text-primary"
              >
                {link.label}
              </Link>
            ))}
          </div>
        ))}
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:px-8">
          <p>© {new Date().getFullYear()} MistriPe. All rights reserved.</p>
          <p>Made for local communities across India.</p>
        </div>
      </div>
    </footer>
  );
}
