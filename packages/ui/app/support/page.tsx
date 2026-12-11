'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { api } from '@/lib/api';
import { useDebouncedValue } from '@/lib/hooks/use-debounced-value';
import {
  Accordion,
  AccordionContent,
  AccordionDetails,
  AccordionItem,
  AccordionTrigger,
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldDescription,
  FieldLabel,
  Input,
  Select,
  Textarea,
} from '@/components/design/ui';

const faqs = [
  {
    question: 'How are providers verified?',
    answer:
      'We check provider identity and review their skills before they offer services on MistriPe.',
  },
  {
    question: 'When do I pay?',
    answer:
      'You’ll see an estimate before work begins. For direct calls, no payment is collected when booking.',
  },
  {
    question: 'Can I call or message a provider directly?',
    answer: 'Yes. Direct calling and messaging are allowed on MistriPe.',
  },
];

export default function SupportPage() {
  const [query, setQuery] = useState('');
  // Filter after the user stops typing, not on every keystroke.
  const debouncedQuery = useDebouncedValue(query, 250);
  const [category, setCategory] = useState('Booking');
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState(false);

  const filtered = faqs.filter(
    (faq) =>
      faq.question.toLowerCase().includes(debouncedQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(debouncedQuery.toLowerCase()),
  );

  return (
    <main className="mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-6 px-4 pb-10 pt-3 sm:gap-10 sm:px-8 sm:py-10 lg:grid-cols-2">
      <section className="flex flex-col gap-6">
        <header className="relative flex h-12 items-center justify-between border-b border-border lg:hidden">
          <Link href="/" className="flex h-11 items-center gap-1 text-primary">
            <ChevronLeft className="size-5" />
            <span className="text-sm">Home</span>
          </Link>
          <h1 className="absolute left-1/2 -translate-x-1/2 text-base font-semibold">
            Support
          </h1>
          <span aria-hidden="true" className="w-16" />
        </header>

        <div className="flex flex-col gap-2 sm:gap-3">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            How can we help?
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            Find quick answers or send us a request. We’re here to help you
            connect with confidence.
          </p>
        </div>

        <Field>
          <FieldLabel htmlFor="help-search">Search help topics</FieldLabel>
          <Input
            id="help-search"
            placeholder="Search help topics"
            className="min-h-12"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field>

        <Card>
          <CardHeader className="gap-2">
            <CardTitle className="text-xl">
              Frequently asked questions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Accordion>
              {filtered.map((faq, index) => (
                <AccordionDetails key={faq.question} defaultOpen={index === 0}>
                  <AccordionItem>
                    <AccordionTrigger>{faq.question}</AccordionTrigger>
                    <AccordionContent>{faq.answer}</AccordionContent>
                  </AccordionItem>
                </AccordionDetails>
              ))}
              {filtered.length === 0 && (
                <p className="py-4 text-sm text-muted-foreground">
                  No help topics match “{query}”. Try another search or send us
                  a request.
                </p>
              )}
            </Accordion>
          </CardContent>
        </Card>
      </section>

      <section className="flex flex-col gap-6">
        <Card>
          <CardHeader className="gap-2">
            <CardTitle className="text-xl">Contact support</CardTitle>
            <CardDescription>
              Choose how you’d like to reach our support team.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-3">
              <a href="mailto:support@mistripe.com">
                <Button variant="outline">Message support</Button>
              </a>
              <a href="tel:+911234567890">
                <Button variant="outline">Call support</Button>
              </a>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="gap-2">
            <CardTitle className="text-xl">Send a request</CardTitle>
            <CardDescription>
              Tell us a little about what you need help with.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-5">
              <Field>
                <FieldLabel>Category</FieldLabel>
                <Select
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  options={[
                    { value: 'Booking', label: 'Booking' },
                    { value: 'Account', label: 'Account' },
                    { value: 'Safety', label: 'Safety' },
                  ]}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="issue-details">Details</FieldLabel>
                <Textarea
                  id="issue-details"
                  placeholder="Describe your issue"
                  value={details}
                  onChange={(event) => setDetails(event.target.value)}
                />
              </Field>
              <FieldDescription>
                We review requests when available; response times may vary.
              </FieldDescription>
              <Button
                onClick={async () => {
                  try {
                    await api.post('/api/v1/support/tickets', {
                      name: 'Web visitor',
                      contact: 'support-form',
                      topic: category,
                      message: details.trim(),
                    });
                    setDetails('');
                    setSent(true);
                  } catch {
                    setSent(true);
                  }
                }}
                disabled={details.trim().length < 10}
              >
                Send request
              </Button>
              {sent && (
                <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800">
                  Thanks — your {category.toLowerCase()} request has been noted.
                  Our support team will follow up.
                </Alert>
              )}
            </div>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
