import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Globe,
  ShieldCheck,
  Sparkles,
  WalletCards,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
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
import "./Become-a-Pro.screen.css";

export default function BecomeAPro() {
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
            aria-pressed={false}
            className="rounded-lg text-foreground text-sm flex px-3 py-2 items-center gap-2"
          >
            <Globe className="size-5" />
            <span>English</span>
          </button>
        </header>
        <main className="flex px-5 pb-8 flex-col gap-6">
          <div className="grid items-center grid-cols-[1fr_auto_1fr]">
            <Button
              variant="ghost"
              size="sm"
              className="justify-self-start"
              onClick={() => navigate("/welcome")}
            >
              Back
            </Button>
            <h1 className="font-semibold text-base">Become a pro</h1>
            <div />
          </div>
          <img
            alt="Electrician safely checking an electrical panel inside a Bengaluru apartment"
            src="/assets/generated/2cb8e90d-569f-40d1-bb10-49b84641d14a.jpg"
            className="shadow-xs rounded-xl w-full h-48 object-cover"
          />
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-2xl tracking-tight">
              Build your local business with LocalConnect
            </h2>
            <p className="text-muted-foreground text-sm">
              Get discovered by people nearby and stay in control of your
              schedule.
            </p>
          </section>
          <section className="rounded-xl bg-card border flex p-4 flex-col gap-4">
            <div className="flex items-start gap-3">
              <WalletCards className="text-primary mt-1 shrink-0 size-5" />
              <div className="flex flex-col gap-1">
                <h3 className="font-semibold text-sm">Set your own rates</h3>
                <p className="text-muted-foreground text-sm">
                  Share an hourly rate and minimum visit charge.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="text-primary mt-1 shrink-0 size-5" />
              <div className="flex flex-col gap-1">
                <h3 className="font-semibold text-sm">Build trust</h3>
                <p className="text-muted-foreground text-sm">
                  Complete identity and skill checks for a verified profile.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CalendarDays className="text-primary mt-1 shrink-0 size-5" />
              <div className="flex flex-col gap-1">
                <h3 className="font-semibold text-sm">Choose your schedule</h3>
                <p className="text-muted-foreground text-sm">
                  Let customers know when you can take a job.
                </p>
              </div>
            </div>
          </section>
          <Card className="rounded-xl bg-card border">
            <CardContent className="p-4">
              <form
                aria-label="Professional onboarding form"
                className="flex flex-col gap-4"
              >
                <FieldGroup className="gap-4">
                  <Field className="gap-2">
                    <FieldLabel>Mobile number</FieldLabel>
                    <InputGroup>
                      <InputGroupAddon>
                        <InputGroupText>+91</InputGroupText>
                      </InputGroupAddon>
                      <InputGroupInput
                        type="tel"
                        defaultValue=""
                        placeholder="Mobile number"
                      />
                    </InputGroup>
                    <FieldDescription>
                      This is a sample prototype; no message is actually sent.
                    </FieldDescription>
                  </Field>
                  <Field className="gap-2">
                    <FieldLabel>Service</FieldLabel>
                    <Select
                      defaultValue="Plumber"
                      items={[
                        { value: "Plumber", label: "Plumber" },
                        { value: "Electrician", label: "Electrician" },
                        { value: "Home cleaner", label: "Home cleaner" },
                        { value: "Carpenter", label: "Carpenter" },
                      ]}
                    >
                      <SelectTrigger>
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
                <Button
                  aria-label="Request onboarding link"
                  type="button"
                  className="font-semibold w-full h-11"
                >
                  Request onboarding link
                </Button>
                <p
                  role="status"
                  className="text-muted-foreground text-sm hidden"
                />
              </form>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}
