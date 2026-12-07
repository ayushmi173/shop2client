import { useNavigate } from "react-router-dom";
import { Globe, LockKeyhole, Phone, Sparkles } from "lucide-react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  ButtonIcon,
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Separator,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Sign-In.screen.css";

export default function SignIn() {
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
          <header className="flex py-6 justify-center">
            <div className="flex justify-center items-center gap-2.5">
              <span className="rounded-xl bg-primary text-primary-foreground flex justify-center items-center size-10">
                <Sparkles className="size-5" />
              </span>
              <span className="font-semibold text-foreground text-lg tracking-tight">
                LocalConnect
              </span>
            </div>
          </header>
          <div className="rounded-2xl bg-muted mx-6 mb-5 overflow-hidden">
            <img
              alt="Friendly Indian homeowner meeting verified local service professionals outside a Bengaluru apartment."
              src="/assets/generated/344d55cd-4d24-4a7e-a1bb-39e37681af07.jpg"
              className="w-full h-36 object-cover"
            />
          </div>
          <main className="flex px-6 flex-col flex-1">
            <div className="flex flex-col flex-1">
              <section className="mb-6">
                <h1 className="font-semibold text-3xl tracking-tight">
                  Welcome back
                </h1>
                <p className="text-muted-foreground mt-2">
                  Sign in to connect with trusted local professionals.
                </p>
              </section>
              <FieldGroup className="gap-4">
                <Field className="gap-2">
                  <FieldLabel htmlFor="phone" className="font-medium">
                    Mobile number
                  </FieldLabel>
                  <InputGroup className="rounded-lg h-12">
                    <InputGroupAddon>
                      <span>+91</span>
                    </InputGroupAddon>
                    <InputGroupInput
                      id="phone"
                      type="tel"
                      placeholder="98765 43210"
                      defaultValue=""
                    />
                  </InputGroup>
                  <FieldDescription>
                    We’ll send a one-time code to verify it’s you.
                  </FieldDescription>
                </Field>
              </FieldGroup>
              <Button
                className="font-medium mt-5 w-full h-12"
                onClick={() => navigate("/worker-search")}
              >
                Continue with OTP
              </Button>
              <div className="text-muted-foreground text-sm flex mt-4 justify-center items-center gap-2">
                <LockKeyhole className="size-4" />
                <span>Your number stays private and secure.</span>
              </div>
              <div className="flex my-6 items-center gap-4">
                <Separator className="flex-1" />
                <span className="text-muted-foreground text-sm">
                  New to LocalConnect?
                </span>
                <Separator className="flex-1" />
              </div>
              <Button
                variant="secondary"
                className="w-full h-12"
                onClick={() => navigate("/create-account")}
              >
                Create an account
              </Button>
            </div>
            <div className="hidden flex-col flex-1">
              <div className="rounded-lg bg-primary/10 text-primary flex mb-5 justify-center items-center size-10">
                <Phone className="size-5" />
              </div>
              <section className="mb-6">
                <h1 className="font-semibold text-3xl tracking-tight">
                  Verify your number
                </h1>
                <p className="text-muted-foreground mt-2">
                  Enter the 6-digit code sent to +91{" "}
                </p>
              </section>
              <FieldGroup className="gap-4">
                <Field className="gap-2">
                  <FieldLabel htmlFor="otp" className="font-medium">
                    One-time password
                  </FieldLabel>
                  <Input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    placeholder="••••••"
                    defaultValue=""
                    className="text-center text-xl tracking-widest h-14"
                  />
                  <FieldDescription className="rounded-md bg-muted p-3">
                    For this prototype, use 246810.
                  </FieldDescription>
                </Field>
              </FieldGroup>
              <Button
                variant="link"
                size="sm"
                className="text-primary mt-3 px-0 self-center h-auto"
              >
                Resend code
              </Button>
              <Button
                className="font-medium mt-5 w-full h-12"
                onClick={() => navigate("/worker-search")}
              >
                Verify and sign in
              </Button>
              <Button variant="outline" className="mt-3 w-full h-12">
                Change number
              </Button>
            </div>
            <Alert className="hidden mt-4">
              <AlertTitle>You’re signed in</AlertTitle>
              <AlertDescription>
                Your LocalConnect session is ready.
              </AlertDescription>
            </Alert>
            <p className="text-center text-muted-foreground text-xs mt-auto py-6">
              By continuing, you agree to our Terms and Privacy Policy.
            </p>
          </main>
        </div>
      </div>
    </div>
  );
}
