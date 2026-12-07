import { useNavigate } from "react-router-dom";
import { Globe, Sparkles } from "lucide-react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  ButtonIcon,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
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
import "./Web-Sign-Up.screen.css";

export default function WebSignUp() {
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
        <main className="grid mx-auto px-8 py-10 gap-10 grid-cols-2 w-full max-w-6xl">
          <section className="flex flex-col justify-center gap-8">
            <img
              alt="Friendly Indian homeowner meeting verified local service professionals outside a Bengaluru apartment."
              src="/assets/generated/344d55cd-4d24-4a7e-a1bb-39e37681af07.jpg"
              className="rounded-2xl mb-2 w-full h-64 max-w-md object-cover"
            />
            <div className="max-w-lg">
              <h1 className="font-semibold text-4xl tracking-tight">
                A better way to get things done.
              </h1>
              <p className="text-muted-foreground text-lg mt-4">
                Join LocalConnect to find dependable help nearby, or grow your
                service business with verified customers.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <div className="shadow-xs rounded-lg bg-card text-card-foreground border px-5 py-4">
                Verified profiles
              </div>
              <div className="shadow-xs rounded-lg bg-card text-card-foreground border px-5 py-4">
                No password to remember
              </div>
              <div className="shadow-xs rounded-lg bg-card text-card-foreground border px-5 py-4">
                Your data stays protected
              </div>
            </div>
          </section>
          <section className="flex flex-col justify-center">
            <Card className="shadow-sm rounded-xl border">
              <CardHeader className="pb-4 gap-2">
                <CardTitle>Create your account</CardTitle>
                <CardDescription>
                  Start with your details. We’ll verify your mobile number.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="flex flex-col gap-5">
                  <FieldGroup className="flex flex-col gap-5">
                    <Field className="gap-2">
                      <FieldLabel htmlFor="full-name">Full name</FieldLabel>
                      <Input
                        defaultValue=""
                        id="full-name"
                        placeholder="e.g. Ananya Rao"
                        className="h-11"
                      />
                    </Field>
                    <Field className="gap-2">
                      <FieldLabel htmlFor="mobile-number">
                        Mobile number
                      </FieldLabel>
                      <InputGroup>
                        <InputGroupAddon>
                          <InputGroupText>+91</InputGroupText>
                        </InputGroupAddon>
                        <InputGroupInput
                          defaultValue=""
                          id="mobile-number"
                          placeholder="98765 43210"
                          className="h-11"
                        />
                      </InputGroup>
                    </Field>
                    <Field className="gap-2">
                      <FieldLabel
                        htmlFor="email-address"
                        className="whitespace-nowrap"
                      >
                        Email (optional)
                      </FieldLabel>
                      <Input
                        defaultValue=""
                        id="email-address"
                        placeholder="you@example.com"
                        className="h-11"
                      />
                    </Field>
                    <Field
                      orientation="horizontal"
                      className="items-start gap-3"
                    >
                      <Checkbox id="terms-accepted" defaultChecked={false} />
                      <FieldLabel
                        htmlFor="terms-accepted"
                        className="font-normal leading-5"
                      >
                        I agree to the Terms of Service and Privacy Policy
                      </FieldLabel>
                    </Field>
                  </FieldGroup>
                  <Button
                    disabled
                    className="font-semibold shadow-xs w-full h-11"
                  >
                    Send verification code
                  </Button>
                  <p className="text-center text-muted-foreground text-sm">
                    No password needed — verification is by one-time code.
                  </p>
                </div>
                <div className="hidden flex-col gap-5">
                  <Button variant="link" className="px-0 w-fit">
                    Edit details
                  </Button>
                  <div>
                    <h2 className="font-semibold text-2xl tracking-tight">
                      Verify your number
                    </h2>
                    <p className="text-muted-foreground text-sm mt-2">
                      Enter the code we sent to +91{" "}
                    </p>
                  </div>
                  <Field className="gap-2">
                    <FieldLabel htmlFor="verification-code">
                      Verification code
                    </FieldLabel>
                    <Input
                      defaultValue=""
                      id="verification-code"
                      placeholder="6-digit code"
                      className="h-11"
                    />
                    <FieldDescription>
                      For this prototype, use 246810.
                    </FieldDescription>
                  </Field>
                  <Button variant="link" className="px-0 w-fit">
                    Resend code
                  </Button>
                  <Button className="font-semibold shadow-xs w-full h-11">
                    {"Verify & create account"}
                  </Button>
                </div>
                <Alert className="bg-muted/60 border-border hidden">
                  <AlertTitle className="font-semibold text-base">
                    You’re all set
                  </AlertTitle>
                  <AlertDescription>
                    Your LocalConnect account has been created.
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
            <p className="text-center text-muted-foreground text-sm mt-6">
              Already have an account?{" "}
              <a href="#sign-in" className="font-medium text-primary">
                Sign in
              </a>
            </p>
          </section>
        </main>
        <footer className="text-muted-foreground text-sm border-t flex mx-auto px-8 py-6 justify-center items-center gap-2 w-full max-w-6xl">
          <span>© 2026 LocalConnect</span>
          <span>·</span>
          <a href="#terms" className="hover:text-foreground">
            Terms
          </a>
          <span>·</span>
          <a href="#privacy" className="hover:text-foreground">
            Privacy
          </a>
          <span>·</span>
          <a href="#support" className="hover:text-foreground">
            Support
          </a>
        </footer>
      </div>
    </div>
  );
}
