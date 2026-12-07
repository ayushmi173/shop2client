import { useNavigate } from "react-router-dom";
import {
  BadgeIndianRupee,
  Globe,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  ButtonIcon,
  Card,
  CardContent,
  CardDescription,
  CardTitle,
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Web-Sign-In.screen.css";

export default function WebSignIn() {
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
            <div className="flex items-center gap-6">
              <a
                href="#support"
                className="font-medium text-primary text-sm"
                onClick={() => navigate("/web-support")}
              >
                Need help?
              </a>
              <span className="font-medium text-muted-foreground text-sm">
                Support
              </span>
            </div>
          </div>
        </header>
        <main className="grid mx-auto px-8 py-12 items-center gap-16 grid-cols-2 w-full max-w-6xl">
          <section className="flex flex-col gap-8">
            <div className="flex flex-col gap-4">
              <img
                alt="Friendly Indian homeowner meeting verified local service professionals outside a Bengaluru apartment."
                src="/assets/generated/344d55cd-4d24-4a7e-a1bb-39e37681af07.jpg"
                className="rounded-xl mb-2 w-full h-64 max-w-lg object-cover"
              />
              <h1 className="font-semibold text-4xl tracking-tight">
                Trusted help, right at home.
              </h1>
              <p className="text-muted-foreground text-lg">
                Book verified local professionals with confidence, from first
                message to finished job.
              </p>
            </div>
            <div className="flex flex-col gap-6">
              <div className="flex items-center gap-4">
                <div className="rounded-lg bg-muted p-3">
                  <ShieldCheck className="text-primary size-5" />
                </div>
                <p className="font-medium">Identity-verified professionals</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="rounded-lg bg-muted p-3">
                  <BadgeIndianRupee className="text-primary size-5" />
                </div>
                <p className="font-medium">Clear pricing before work begins</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="rounded-lg bg-muted p-3">
                  <LockKeyhole className="text-primary size-5" />
                </div>
                <p className="font-medium">Your phone number stays private</p>
              </div>
            </div>
          </section>
          <section className="flex flex-col items-center gap-6">
            <Card className="shadow-sm rounded-xl border w-full max-w-lg">
              <CardContent className="flex p-8 flex-col gap-6">
                <div className="flex flex-col gap-2">
                  <CardTitle className="text-2xl">Welcome back</CardTitle>
                  <CardDescription>
                    Sign in to your LocalConnect account.
                  </CardDescription>
                </div>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="signin-phone">
                      Mobile number
                    </FieldLabel>
                    <InputGroup>
                      <InputGroupAddon>
                        <InputGroupText>+91</InputGroupText>
                      </InputGroupAddon>
                      <InputGroupInput
                        defaultValue=""
                        id="signin-phone"
                        placeholder="98765 43210"
                        type="tel"
                      />
                    </InputGroup>
                    <FieldDescription>
                      We’ll send a one-time code to verify it’s you.
                    </FieldDescription>
                  </Field>
                </FieldGroup>
                <Button className="w-full">Continue with OTP</Button>
                <div className="text-muted-foreground text-sm flex justify-center items-center gap-2">
                  <LockKeyhole className="size-4" />
                  Password-free and secure.
                </div>
              </CardContent>
              <CardContent className="hidden p-8 flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <CardTitle className="text-2xl">Verify your number</CardTitle>
                  <CardDescription>
                    Enter the 6-digit code sent to +91{" "}
                  </CardDescription>
                </div>
                <Field>
                  <FieldLabel htmlFor="signin-otp">
                    One-time password
                  </FieldLabel>
                  <Input
                    defaultValue=""
                    id="signin-otp"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="246810"
                  />
                  <FieldDescription>
                    For this prototype, use 246810.
                  </FieldDescription>
                </Field>
                <Button variant="link" className="px-0 self-start">
                  Resend code
                </Button>
                <Button className="w-full">Verify and sign in</Button>
                <Button variant="ghost" className="w-full">
                  Change number
                </Button>
              </CardContent>
              <CardContent className="hidden p-8">
                <Alert>
                  <AlertTitle>You’re signed in</AlertTitle>
                  <AlertDescription>
                    Your LocalConnect session is ready.
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
            <a
              href="#create-account"
              className="font-medium text-primary text-sm hover:underline"
              onClick={() => navigate("/web-sign-up")}
            >
              New here? Create an account
            </a>
          </section>
        </main>
        <footer className="text-center text-muted-foreground text-sm border-t mx-auto px-8 py-6 w-full max-w-6xl">
          © 2026 LocalConnect · Terms · Privacy · Support
        </footer>
      </div>
    </div>
  );
}
