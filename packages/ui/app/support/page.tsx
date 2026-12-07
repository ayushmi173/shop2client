'use client';

import { useState } from 'react';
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
  const [category, setCategory] = useState('Booking');
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState(false);

  const filtered = faqs.filter(
    (faq) =>
      faq.question.toLowerCase().includes(query.toLowerCase()) ||
      faq.answer.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <main className="mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-10 px-4 py-10 sm:px-8 lg:grid-cols-2">
      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">How can we help?</h1>
          <p className="text-muted-foreground">
            Find quick answers or send us a request. We’re here to help you connect with
            confidence.
          </p>
        </div>

        <Field>
          <FieldLabel htmlFor="help-search">Search help topics</FieldLabel>
          <Input
            id="help-search"
            placeholder="Search help topics"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Field>

        <Card>
          <CardHeader className="gap-2">
            <CardTitle className="text-xl">Frequently asked questions</CardTitle>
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
                  No help topics match “{query}”. Try another search or send us a request.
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
            <CardDescription>Choose how you’d like to reach our support team.</CardDescription>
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
            <CardDescription>Tell us a little about what you need help with.</CardDescription>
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
              <Button onClick={() => setSent(true)} disabled={!details.trim()}>
                Send request
              </Button>
              {sent && (
                <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800">
                  Thanks — your {category.toLowerCase()} request has been noted. Our support team
                  will follow up.
                </Alert>
              )}
            </div>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
