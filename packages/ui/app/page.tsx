import Link from 'next/link';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/design/ui';

const cards = [
  {
    title: 'How it works',
    description: 'Find trusted help, connect directly, and book with confidence.',
    href: '/how-it-works',
    cta: 'See how it works',
  },
  {
    title: 'Become a pro',
    description: 'Grow your local business by connecting with nearby customers.',
    href: '/become-a-pro',
    cta: 'Get started',
  },
  {
    title: 'Support',
    description: 'Get help with bookings and using MistriPe.',
    href: '/support',
    cta: 'Get support',
  },
];

export default function HomePage() {
  return (
    <div className="bg-background text-foreground">
      <main className="mx-auto w-full max-w-7xl px-4 pb-12 sm:px-8">
        <section className="grid items-center gap-8 py-8 sm:gap-12 sm:py-12 lg:grid-cols-2 lg:gap-16 lg:py-16">
          <div className="flex flex-col items-start gap-6">
            <p className="text-sm font-semibold tracking-wide text-primary">
              INDIRANAGAR · BENGALURU
            </p>
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl">
              Trusted help, right at home.
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
              Book verified local professionals, message or call directly, and know what to
              expect.
            </p>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <Link href="/workers" className="w-full sm:w-auto">
                <Button size="lg" className="w-full shadow-xs hover:shadow-sm sm:w-auto">
                  Find a professional
                </Button>
              </Link>
              <Link href="/auth?mode=signup" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full hover:bg-accent sm:w-auto"
                >
                  Create an account
                </Button>
              </Link>
            </div>
            <Link
              href="/auth"
              className="text-sm font-normal text-muted-foreground hover:text-primary"
            >
              Already have an account? Sign in
            </Link>
          </div>

          <div className="relative order-first h-56 overflow-hidden rounded-xl border border-border bg-muted sm:h-96 lg:order-none">
            <img
              src="/assets/generated/344d55cd-4d24-4a7e-a1bb-39e37681af07.jpg"
              alt="A friendly Indian homeowner meeting verified local professionals outside an apartment"
              className="size-full object-cover"
            />
          </div>
        </section>

        <section className="grid gap-5 md:grid-cols-3">
          {cards.map((card) => (
            <Card
              key={card.title}
              className="flex h-full flex-col transition-colors hover:border-primary/40 hover:shadow-sm"
            >
              <CardHeader className="gap-3">
                <CardTitle className="text-xl">{card.title}</CardTitle>
                <CardDescription>{card.description}</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Link href={card.href}>
                  <Button variant="outline" className="hover:bg-accent">
                    {card.cta}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="mt-10 grid gap-0 rounded-xl border border-border bg-muted/60 p-6 md:grid-cols-3">
          <div className="flex items-center justify-center text-center text-sm font-medium text-foreground">
            <span>Identity checked</span>
          </div>
          <div className="flex items-center justify-center border-t border-border pt-4 text-center text-sm font-medium text-foreground md:border-l md:border-t-0 md:pl-6 md:pt-0">
            <span>Clear pricing</span>
          </div>
          <div className="flex items-center justify-center border-t border-border pt-4 text-center text-sm font-medium text-foreground md:border-l md:border-t-0 md:pl-6 md:pt-0">
            <span>Your number stays private</span>
          </div>
        </section>
      </main>
    </div>
  );
}
