import { useNavigate } from "react-router-dom";
import { Sparkles } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionTrigger,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Web-Support.screen.css";

export default function WebSupport() {
  const navigate = useNavigate();
  return (
    <div data-appearance="light">
      <div className="bg-background text-foreground w-full h-fit h-fit min-h-screen w-screen min-w-screen max-w-screen overflow-visible">
        <header
          aria-label="LocalConnect navigation"
          className="bg-background border-t-border border-r-border border-b border-b-border border-l-border w-full"
        >
          <div className="flex mx-auto px-8 justify-between items-center w-full h-16 max-w-7xl">
            <a
              href="#discover"
              aria-label="LocalConnect home"
              className="text-foreground flex items-center gap-2"
              onClick={() => navigate("/web-search")}
            >
              <Sparkles className="text-primary size-4" />
              <span className="font-semibold text-lg tracking-tight">
                LocalConnect
              </span>
            </a>
            <nav
              aria-label="Main navigation"
              className="hidden items-center gap-7 lg:flex"
            >
              <a
                href="#discover"
                className="font-medium text-muted-foreground text-sm hover:text-primary"
                onClick={() => navigate("/web-search")}
              >
                Discover
              </a>
              <a
                href="#how-it-works"
                className="font-medium text-muted-foreground text-sm hover:text-primary"
                onClick={() => navigate("/web-how-it-works")}
              >
                How it works
              </a>
              <a
                href="#become-a-pro"
                className="font-medium text-muted-foreground text-sm hover:text-primary"
                onClick={() => navigate("/web-become-a-pro")}
              >
                Become a pro
              </a>
              <a
                href="#support"
                aria-current="page"
                className="font-medium text-primary text-sm"
              >
                Support
              </a>
            </nav>
            <div className="flex items-center gap-5">
              <div
                aria-label="Language"
                className="rounded-md border border-border flex p-1 items-center"
              >
                <button
                  type="button"
                  aria-pressed={true}
                  className="font-medium rounded-sm text-xs px-2 py-1"
                >
                  English
                </button>
                <button
                  type="button"
                  aria-pressed={false}
                  className="font-medium rounded-sm text-xs px-2 py-1"
                >
                  हिन्दी
                </button>
              </div>
              <a
                href="#sign-in"
                className="font-medium text-muted-foreground text-sm hover:text-primary"
                onClick={() => navigate("/web-sign-in")}
              >
                Sign in
              </a>
              <a
                href="#get-started"
                className="font-medium rounded-md bg-primary text-primary-foreground text-sm px-4 py-2 hover:bg-accent hover:text-foreground"
                onClick={() => navigate("/web-sign-up")}
              >
                Get started
              </a>
            </div>
          </div>
        </header>
        <main className="grid mx-auto px-8 py-10 items-start gap-10 grid-cols-1 w-full max-w-7xl lg:grid-cols-2">
          <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <h1 className="font-semibold text-3xl tracking-tight">
                How can we help?
              </h1>
              <p className="text-muted-foreground">
                Find quick answers or send us a request. We’re here to help you
                connect with confidence.
              </p>
            </div>
            <FieldGroup className="gap-3">
              <Field className="gap-2">
                <FieldLabel htmlFor="help-search">
                  Search help topics
                </FieldLabel>
                <Input
                  id="help-search"
                  placeholder="Search help topics"
                  defaultValue=""
                />
                <FieldDescription className="hidden">
                  Showing help topics for “”
                </FieldDescription>
              </Field>
            </FieldGroup>
            <Card className="w-full">
              <CardHeader className="gap-2">
                <CardTitle className="text-xl">
                  Frequently asked questions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Accordion>
                  <AccordionItem value="verification">
                    <AccordionHeader>
                      <AccordionTrigger className="font-medium text-left hover:text-primary">
                        How are providers verified?
                      </AccordionTrigger>
                    </AccordionHeader>
                    <AccordionContent className="text-muted-foreground text-sm leading-6">
                      We check provider identity and review their skills before
                      they offer services on LocalConnect.
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="payment">
                    <AccordionHeader>
                      <AccordionTrigger className="font-medium text-left hover:text-primary">
                        When do I pay?
                      </AccordionTrigger>
                    </AccordionHeader>
                    <AccordionContent className="text-muted-foreground text-sm leading-6">
                      You’ll see an estimate before work begins. For direct
                      calls, no payment is collected when booking.
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="direct-contact">
                    <AccordionHeader>
                      <AccordionTrigger className="font-medium text-left hover:text-primary">
                        Can I call or message a provider directly?
                      </AccordionTrigger>
                    </AccordionHeader>
                    <AccordionContent className="text-muted-foreground text-sm leading-6">
                      Yes. Direct calling and messaging are allowed on
                      LocalConnect.
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>
          </section>
          <section className="flex flex-col gap-6">
            <Card className="w-full">
              <CardHeader className="gap-2">
                <CardTitle className="text-xl">Contact support</CardTitle>
                <CardDescription>
                  Choose how you’d like to reach our support team.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="outline"
                    className="hover:bg-accent hover:text-accent-foreground"
                  >
                    Message support
                  </Button>
                  <Button
                    variant="outline"
                    className="hover:bg-accent hover:text-accent-foreground"
                  >
                    Call support
                  </Button>
                </div>
                <p className="text-muted-foreground text-sm hidden">
                  This is a sample action; live support is not connected.
                </p>
              </CardContent>
            </Card>
            <Card className="w-full">
              <CardHeader className="gap-2">
                <CardTitle className="text-xl">Send a request</CardTitle>
                <CardDescription>
                  Tell us a little about what you need help with.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <FieldGroup className="gap-5">
                  <Field className="gap-2">
                    <FieldLabel>Category</FieldLabel>
                    <Select
                      defaultValue="Booking"
                      items={[
                        { value: "Booking", label: "Booking" },
                        { value: "Account", label: "Account" },
                        { value: "Safety", label: "Safety" },
                      ]}
                    >
                      <SelectTrigger aria-label="Category">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Booking">Booking</SelectItem>
                        <SelectItem value="Account">Account</SelectItem>
                        <SelectItem value="Safety">Safety</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field orientation="vertical" className="gap-2">
                    <FieldLabel htmlFor="issue-details">Details</FieldLabel>
                    <Textarea
                      id="issue-details"
                      placeholder="Describe your issue"
                      defaultValue=""
                    />
                  </Field>
                  <Field>
                    <FieldDescription>
                      We review requests when available; response times may
                      vary.
                    </FieldDescription>
                  </Field>
                  <Button>Send request</Button>
                  <p className="text-muted-foreground text-sm hidden">
                    This is a sample prototype. No backend request was sent.
                  </p>
                </FieldGroup>
              </CardContent>
            </Card>
          </section>
        </main>
      </div>
    </div>
  );
}
