import { useNavigate } from "react-router-dom";
import { Globe, LockKeyhole, Sparkles } from "lucide-react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  ButtonIcon,
  Checkbox,
  Field,
  FieldGroup,
  FieldLabel,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Create-Account.screen.css";

export default function CreateAccount() {
  const navigate = useNavigate();
  return (
    <div data-appearance="light">
      <div className="bg-background text-foreground w-full h-fit h-fit min-h-screen w-screen min-w-screen max-w-screen overflow-visible">
        <div className="flex px-4 pt-2 justify-end">
          <Button variant="ghost" size="sm" aria-label="Change language">
            <ButtonIcon icon={Globe} className="size-4" />
            English
          </Button>
        </div>
        <div className="flex flex-col min-h-screen">
          <div className="px-6 pb-8 flex-1 overflow-y-auto">
            <header className="flex pt-12 pb-10 justify-center">
              <div className="flex justify-center items-center gap-2.5">
                <span className="rounded-xl bg-primary text-primary-foreground flex justify-center items-center size-10">
                  <Sparkles className="size-5" />
                </span>
                <span className="font-semibold text-foreground text-lg tracking-tight">
                  LocalConnect
                </span>
              </div>
            </header>
            <div className="rounded-2xl bg-muted mb-6 overflow-hidden">
              <img
                src="/assets/generated/344d55cd-4d24-4a7e-a1bb-39e37681af07.jpg"
                alt="Friendly Indian homeowner meeting verified local service professionals outside a Bengaluru apartment."
                className="w-full h-40 object-cover"
              />
            </div>
            <section className="flex flex-col gap-6">
              <div>
                <h1 className="font-semibold text-3xl tracking-tight">
                  Create your account
                </h1>
                <p className="text-muted-foreground mt-2">
                  Join your neighborhood’s trusted services community.
                </p>
              </div>
              <FieldGroup className="gap-5">
                <Field className="gap-2">
                  <FieldLabel className="font-medium text-sm">
                    Full name
                  </FieldLabel>
                  <Input placeholder="e.g. Ananya Rao" defaultValue="" />
                </Field>
                <Field className="gap-2">
                  <FieldLabel className="font-medium text-sm">
                    Mobile number
                  </FieldLabel>
                  <InputGroup>
                    <InputGroupAddon>
                      <InputGroupText>+91</InputGroupText>
                    </InputGroupAddon>
                    <InputGroupInput
                      placeholder="98765 43210"
                      defaultValue=""
                    />
                  </InputGroup>
                </Field>
                <Field className="gap-2">
                  <FieldLabel className="font-medium whitespace-nowrap text-sm">
                    Email (optional)
                  </FieldLabel>
                  <Input placeholder="you@example.com" defaultValue="" />
                </Field>
              </FieldGroup>
              <div className="flex items-start gap-3">
                <Checkbox defaultChecked={false} />
                <p className="text-sm leading-5">
                  I agree to the Terms of Service and Privacy Policy
                </p>
              </div>
              <div className="flex flex-col gap-4">
                <Button
                  disabled
                  className="font-semibold text-base w-full h-12"
                  onClick={() => navigate("/worker-search")}
                >
                  Send verification code
                </Button>
                <p className="text-center text-muted-foreground text-sm">
                  We’ll verify your number with a one-time code. No password
                  needed.
                </p>
              </div>
            </section>
            <section className="hidden flex-col gap-6">
              <div>
                <h1 className="font-semibold text-3xl tracking-tight">
                  Verify your number
                </h1>
                <p className="text-muted-foreground mt-2">
                  Enter the code we sent to +91{" "}
                </p>
              </div>
              <Field className="gap-2">
                <FieldLabel className="font-medium text-sm">
                  6-digit code
                </FieldLabel>
                <Input placeholder="6-digit code" defaultValue="" />
              </Field>
              <p className="text-muted-foreground text-sm">
                For this prototype, use 246810.
              </p>
              <div className="flex flex-col gap-3">
                <Button
                  className="font-semibold text-base w-full h-12"
                  onClick={() => navigate("/worker-search")}
                >
                  {"Verify & create account"}
                </Button>
                <Button variant="link" className="self-center">
                  Resend code
                </Button>
                <Button variant="outline" className="w-full h-11">
                  Edit details
                </Button>
              </div>
            </section>
            <Alert className="hidden">
              <AlertTitle>You’re all set</AlertTitle>
              <AlertDescription>
                Your LocalConnect account has been created.
              </AlertDescription>
            </Alert>
            <div className="text-center text-muted-foreground text-xs border-t flex mt-8 pt-5 justify-center items-start gap-2">
              <LockKeyhole className="mt-0.5 shrink-0 size-4" />
              <p>
                Your details are protected and only used to manage your account.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
