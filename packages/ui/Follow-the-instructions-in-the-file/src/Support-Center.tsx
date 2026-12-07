import { useNavigate } from "react-router-dom";
import { Globe, Sparkles } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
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
import "./Support-Center.screen.css";

export default function SupportCenter() {
  const navigate = useNavigate();
  return (
    <div data-appearance="light">
      <div className="bg-background text-foreground w-full h-fit h-fit min-h-screen w-screen min-w-screen max-w-screen overflow-visible">
        <header className="bg-background flex px-5 py-3 justify-between items-center">
          <div className="flex items-center gap-2.5">
            <span className="rounded-xl bg-primary text-primary-foreground flex justify-center items-center size-10">
              <Sparkles className="size-5" />
            </span>
            <span className="font-semibold text-foreground text-lg tracking-tight">
              LocalConnect
            </span>
          </div>
          <button
            type="button"
            aria-label="Switch language to Hindi"
            aria-pressed="false"
            className="rounded-lg text-foreground text-sm flex px-3 py-2 items-center gap-2"
          >
            <Globe className="size-5" />
            <span>English</span>
          </button>
        </header>
        <main className="flex mx-auto px-5 pb-8 flex-col gap-6 w-full max-w-md overflow-y-auto">
          <div className="border-b grid py-2 items-center grid-cols-3">
            <Button
              variant="ghost"
              size="sm"
              aria-label="Back"
              onClick={() => navigate("/welcome")}
            >
              Back
            </Button>
            <h1 className="font-semibold text-center text-base">Support</h1>
            <span aria-hidden="true" />
          </div>
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-2xl tracking-tight">
              How can we help?
            </h2>
            <p className="text-muted-foreground text-sm">
              Find clear answers or send our team a support request.
            </p>
          </section>
          <p className="rounded-lg bg-muted text-muted-foreground text-sm border hidden p-3" />
          <Field className="gap-2">
            <FieldLabel htmlFor="help-search">Search help topics</FieldLabel>
            <Input
              aria-label="Search help topics"
              defaultValue=""
              id="help-search"
              placeholder="Search help topics"
              className="min-h-12"
            />
          </Field>
          <p className="text-muted-foreground text-sm hidden">
            Showing help topics for{" "}
          </p>
          <Accordion
            className="rounded-xl bg-card border px-4"
            defaultValue={["verified"]}
          >
            <AccordionItem value="verified" className="border-b py-1">
              <AccordionHeader>
                <AccordionTrigger className="text-left py-3 min-h-12">
                  How are professionals verified?
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel>
                <AccordionContent className="text-muted-foreground text-sm pb-3">
                  Identity and skill documents are checked before a professional
                  is activated.
                </AccordionContent>
              </AccordionPanel>
            </AccordionItem>
            <AccordionItem value="payment" className="border-b py-1">
              <AccordionHeader>
                <AccordionTrigger className="text-left py-3 min-h-12">
                  When do I pay?
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel>
                <AccordionContent className="text-muted-foreground text-sm pb-3">
                  Estimates are shown before work begins. Direct calls do not
                  require a booking payment.
                </AccordionContent>
              </AccordionPanel>
            </AccordionItem>
            <AccordionItem value="contact" className="py-1">
              <AccordionHeader>
                <AccordionTrigger className="text-left py-3 min-h-12">
                  Can I contact a professional directly?
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel>
                <AccordionContent className="text-muted-foreground text-sm pb-3">
                  Yes, you can message or call a professional directly.
                </AccordionContent>
              </AccordionPanel>
            </AccordionItem>
          </Accordion>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Contact support</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Button className="min-h-12">Message support</Button>
              <Button variant="outline" className="min-h-12">
                Call support
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Send a support request</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                aria-label="Support request form"
                className="flex flex-col gap-5"
              >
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
                    <SelectTrigger aria-label="Category" className="min-h-12">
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
                  <FieldLabel htmlFor="support-details">Details</FieldLabel>
                  <Textarea
                    defaultValue=""
                    id="support-details"
                    placeholder="Tell us what happened"
                    className="min-h-24"
                  />
                </Field>
                <Button type="button" className="min-h-12">
                  Send request
                </Button>
              </form>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}
