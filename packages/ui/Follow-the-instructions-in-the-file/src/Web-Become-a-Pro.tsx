import { Sparkles } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardImage,
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
  Select,
  SelectContent,
  SelectItem,
  SelectList,
  SelectTrigger,
  SelectValue,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Web-Become-a-Pro.screen.css";

export default function WebBecomeAPro() {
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
              >
                Discover
              </a>
              <a
                href="#how-it-works"
                className="font-medium text-muted-foreground text-sm hover:text-primary"
              >
                How it works
              </a>
              <a
                href="#become-a-pro"
                aria-current="page"
                className="font-medium text-primary text-sm"
              >
                Become a pro
              </a>
              <a
                href="#support"
                className="font-medium text-muted-foreground text-sm hover:text-primary"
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
              >
                Sign in
              </a>
              <a
                href="#get-started"
                className="font-medium rounded-md bg-primary text-primary-foreground text-sm px-4 py-2 hover:bg-accent hover:text-foreground"
              >
                Get started
              </a>
            </div>
          </div>
        </header>
        <main className="grid mx-auto px-8 py-10 items-start gap-10 grid-cols-1 w-full max-w-7xl lg:grid-cols-2">
          <section className="flex flex-col gap-8">
            <div className="flex flex-col gap-4">
              <p className="font-semibold text-primary text-sm tracking-wide">
                FOR LOCAL PROFESSIONALS
              </p>
              <h1 className="font-semibold text-4xl tracking-tight">
                Build your local business with LocalConnect
              </h1>
              <p className="text-muted-foreground text-lg">
                Get discovered by people nearby and stay in control of your
                schedule.
              </p>
            </div>
            <div className="flex flex-col gap-6">
              <div className="border-y-border border-r-border border-l-2 border-l-border flex pl-4 flex-col gap-1">
                <h2 className="font-semibold text-base">Set your own rates</h2>
                <p className="text-muted-foreground text-sm">
                  Choose your hourly rate and minimum visit charge.
                </p>
              </div>
              <div className="border-y-border border-r-border border-l-2 border-l-border flex pl-4 flex-col gap-1">
                <h2 className="font-semibold text-base">Build trust</h2>
                <p className="text-muted-foreground text-sm">
                  Identity and skill checks help build trust.
                </p>
              </div>
              <div className="border-y-border border-r-border border-l-2 border-l-border flex pl-4 flex-col gap-1">
                <h2 className="font-semibold text-base">
                  Choose your schedule
                </h2>
                <p className="text-muted-foreground text-sm">
                  Show people when you are available.
                </p>
              </div>
            </div>
          </section>
          <section className="flex flex-col gap-5">
            <Card className="rounded-xl overflow-hidden">
              <CardImage
                alt="Indian electrician safely checking an electrical panel in a Bengaluru apartment"
                src="/assets/generated/2cb8e90d-569f-40d1-bb10-49b84641d14a.jpg"
                className="w-full h-72 object-cover"
              />
            </Card>
            <Card className="rounded-xl">
              <CardContent className="flex p-6 flex-col gap-5">
                <FieldGroup className="flex flex-col gap-5">
                  <Field className="flex flex-col gap-2">
                    <FieldLabel htmlFor="mobile">Mobile number</FieldLabel>
                    <InputGroup>
                      <InputGroupAddon>
                        <InputGroupText>+91</InputGroupText>
                      </InputGroupAddon>
                      <InputGroupInput
                        id="mobile"
                        type="tel"
                        defaultValue=""
                        placeholder="10-digit mobile number"
                      />
                    </InputGroup>
                  </Field>
                  <Field className="flex flex-col gap-2">
                    <FieldLabel htmlFor="service">Select service</FieldLabel>
                    <Select
                      defaultValue="Plumber"
                      items={[
                        { value: "Plumber", label: "Plumber" },
                        { value: "Electrician", label: "Electrician" },
                        { value: "Home cleaner", label: "Home cleaner" },
                        { value: "Carpenter", label: "Carpenter" },
                      ]}
                    >
                      <SelectTrigger id="service">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectList>
                          <SelectItem value="Plumber">Plumber</SelectItem>
                          <SelectItem value="Electrician">
                            Electrician
                          </SelectItem>
                          <SelectItem value="Home cleaner">
                            Home cleaner
                          </SelectItem>
                          <SelectItem value="Carpenter">Carpenter</SelectItem>
                        </SelectList>
                      </SelectContent>
                    </Select>
                  </Field>
                </FieldGroup>
                <FieldDescription>
                  This is a sample prototype. No message will be sent.
                </FieldDescription>
                <p className="text-sm hidden">
                  Sample confirmation: your onboarding link request is noted.
                </p>
                <Button type="button">Request onboarding link</Button>
              </CardContent>
            </Card>
          </section>
        </main>
      </div>
    </div>
  );
}
