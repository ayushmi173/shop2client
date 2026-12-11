import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Card, CardContent } from '@/components/design/ui';

const sections = [
  {
    title: 'Information we collect',
    body: [
      'Account details you give us, such as your name, phone number and email address.',
      'Request and booking details, including the service you need, the address you share and messages you send through the app.',
      'Device and usage information needed to keep the app working, such as app version and error reports.',
    ],
  },
  {
    title: 'Location',
    body: [
      'If you allow it, we use your device location to show professionals near you. You can turn location access off in your device settings; search results will then rely on the city you enter.',
    ],
  },
  {
    title: 'How we use your information',
    body: [
      'To connect you with professionals, to show relevant results and to keep bookings working.',
      'To verify professional profiles and to review reports about safety or misuse.',
      'To send service messages about your requests. Marketing messages are optional.',
    ],
  },
  {
    title: 'Sharing',
    body: [
      'When you contact or book a professional, they see the details needed to do the job, such as your name, the service requested and the address you provide.',
      'Your phone number stays private until you choose to share it by calling or messaging a professional.',
      'We use payment and messaging providers to operate the service. We do not sell your personal data.',
    ],
  },
  {
    title: 'Professional leaderboard',
    body: [
      'Professionals can choose whether to appear on the public Great Work leaderboard. If they opt in, we display their public profile name and photo, service, city, rating and counts of completed jobs and approved reviews for the selected period. They can opt out at any time in worker settings.',
    ],
  },
  {
    title: 'Identity documents',
    body: [
      'Documents submitted by professionals for verification are stored securely and used only for identity and skill checks. They are not shown on public profiles.',
    ],
  },
  {
    title: 'Retention',
    body: [
      'We keep account and booking records for as long as your account is active and for a reasonable period afterwards where we need them for legal, tax or dispute purposes.',
    ],
  },
  {
    title: 'Your choices',
    body: [
      'You can update your profile details in the app, turn off non-essential notifications and ask us to delete your account.',
      'To request a copy of your data or its deletion, contact support from the account you want to review.',
    ],
  },
  {
    title: 'Security',
    body: [
      'We protect data in transit and at rest, and limit access to the people who need it to run the service. No system is completely secure, so please keep your login details private.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 pb-12 pt-3 sm:px-8 sm:py-12">
      <header className="relative mb-5 flex h-12 items-center justify-between border-b border-border lg:hidden">
        <Link href="/" className="flex h-11 items-center gap-1 text-primary">
          <ChevronLeft className="size-5" />
          <span className="text-sm">Home</span>
        </Link>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-base font-semibold">
          Privacy
        </h1>
        <span aria-hidden="true" className="w-16" />
      </header>

      <p className="text-sm font-semibold tracking-wider text-primary">LEGAL</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-4xl">
        Privacy policy
      </h1>
      <p className="mt-2 text-sm text-muted-foreground sm:text-base">
        Last updated 8 December 2026
      </p>

      <p className="mt-6 text-sm text-muted-foreground sm:text-base">
        This policy explains what MistriPe collects, why we need it and the
        choices you have.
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
        Want to review or delete your data?{' '}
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
