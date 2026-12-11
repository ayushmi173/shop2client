import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Card, CardContent } from '@/components/design/ui';

const sections = [
  {
    title: 'Using MistriPe',
    body: [
      'MistriPe helps people in India find and contact local service professionals. You must be at least 18 years old and able to enter into a contract to use the service.',
      'You agree to provide accurate details when creating an account or sending a request, and to keep your login details secure.',
    ],
  },
  {
    title: 'Professionals on MistriPe',
    body: [
      'Professionals are independent service providers. Identity and skill documents are reviewed before a profile is activated, but verification confirms documents, not the outcome of any job.',
      'Professionals set their own rates and availability and are responsible for the work they agree to carry out.',
    ],
  },
  {
    title: 'Bookings, estimates and payment',
    body: [
      'Estimates shown in the app are indicative. Confirm the scope and final price with your professional before work begins.',
      'Direct calls and messages do not require a booking payment. Where a booking is placed, payment is held until the job is marked complete.',
    ],
  },
  {
    title: 'Cancellations and disputes',
    body: [
      'Contact the professional as early as possible if your plans change. Repeated late cancellations may affect your account.',
      'If something goes wrong, raise it with the professional first, then contact support. We may review chat and booking records to help resolve a dispute.',
    ],
  },
  {
    title: 'Reviews and content',
    body: [
      'Reviews should describe your own experience and must not contain abuse, personal data or misleading claims. We may remove content that breaks these rules.',
      'By posting a review you allow MistriPe to display it alongside the professional’s profile.',
    ],
  },
  {
    title: 'Acceptable use',
    body: [
      'Do not use MistriPe to harass anyone, to send spam, to collect data from the service, or to arrange work that is illegal in your area.',
      'Accounts that break these terms may be limited or closed.',
    ],
  },
  {
    title: 'Liability',
    body: [
      'MistriPe connects customers and professionals; it does not perform the work. To the extent permitted by law, we are not liable for the quality, timing or safety of work agreed between users.',
      'Nothing in these terms limits rights you have under applicable consumer law.',
    ],
  },
  {
    title: 'Changes to these terms',
    body: [
      'We may update these terms as the service changes. Material changes will be shown in the app before they take effect.',
    ],
  },
];

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 pb-12 pt-3 sm:px-8 sm:py-12">
      <header className="relative mb-5 flex h-12 items-center justify-between border-b border-border lg:hidden">
        <Link href="/" className="flex h-11 items-center gap-1 text-primary">
          <ChevronLeft className="size-5" />
          <span className="text-sm">Home</span>
        </Link>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-base font-semibold">
          Terms
        </h1>
        <span aria-hidden="true" className="w-16" />
      </header>

      <p className="text-sm font-semibold tracking-wider text-primary">LEGAL</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-4xl">
        Terms of service
      </h1>
      <p className="mt-2 text-sm text-muted-foreground sm:text-base">
        Last updated 8 December 2026
      </p>

      <p className="mt-6 text-sm text-muted-foreground sm:text-base">
        These terms cover your use of MistriPe, including browsing
        professionals, sending requests and booking work through the app.
      </p>

      <Card className="mt-6">
        <CardContent className="flex flex-col gap-6 py-2">
          {sections.map((section) => (
            <section key={section.title} className="flex flex-col gap-2">
              <h2 className="text-base font-semibold sm:text-lg">
                {section.title}
              </h2>
              {section.body.map((paragraph) => (
                <p
                  key={paragraph}
                  className="text-sm text-muted-foreground sm:text-base"
                >
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </CardContent>
      </Card>

      <p className="mt-6 text-sm text-muted-foreground">
        Questions about these terms?{' '}
        <Link
          href="/support"
          className="font-medium text-primary hover:underline"
        >
          Contact support
        </Link>
        .
      </p>
    </main>
  );
}
