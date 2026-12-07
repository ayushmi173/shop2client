import { useNavigate } from "react-router-dom";
import { Sparkles } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Web-Welcome.screen.css";

export default function WebWelcome() {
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
                aria-current="page"
                className="font-medium text-primary text-sm"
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
                className="font-medium text-muted-foreground text-sm hover:text-primary"
                onClick={() => navigate("/web-support")}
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
        <main className="mx-auto px-8 pb-12 w-full max-w-7xl">
          <section className="grid py-14 items-center gap-12 lg:py-16 lg:gap-16 lg:grid-cols-2">
            <div className="flex flex-col items-start gap-6">
              <p className="font-semibold text-primary text-sm tracking-wide">
                INDIRANAGAR · BENGALURU
              </p>
              <h1 className="font-bold text-foreground text-5xl leading-tight tracking-tight">
                Trusted help, right at home.
              </h1>
              <p className="text-muted-foreground text-lg leading-relaxed max-w-xl">
                Book verified local professionals, message or call directly, and
                know what to expect.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  size="lg"
                  className="shadow-xs hover:shadow-sm"
                  onClick={() => navigate("/web-search")}
                >
                  Find a professional
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="hover:bg-accent"
                  onClick={() => navigate("/web-sign-up")}
                >
                  Create an account
                </Button>
              </div>
              <Button
                variant="link"
                className="font-normal text-muted-foreground text-sm px-0 h-auto hover:text-primary"
                onClick={() => navigate("/web-sign-in")}
              >
                Already have an account? Sign in
              </Button>
            </div>
            <div className="rounded-xl bg-muted border border-border relative h-96 overflow-hidden">
              <img
                src="/assets/generated/344d55cd-4d24-4a7e-a1bb-39e37681af07.jpg"
                alt="A friendly Indian homeowner meeting verified local professionals outside an apartment"
                className="size-full object-cover"
              />
            </div>
          </section>
          <div
            role="status"
            className="rounded-lg bg-card text-card-foreground text-sm border border-border hidden mb-8 px-5 py-4"
          />
          <section className="grid gap-5 md:grid-cols-3">
            <Card className="transition-colors flex flex-col h-full hover:shadow-sm hover:border-primary/40">
              <CardHeader className="gap-3">
                <CardTitle className="text-xl">How it works</CardTitle>
                <CardDescription>
                  Find trusted help, connect directly, and book with confidence.
                </CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button
                  variant="outline"
                  className="hover:bg-accent"
                  onClick={() => navigate("/web-how-it-works")}
                >
                  See how it works
                </Button>
              </CardContent>
            </Card>
            <Card className="transition-colors flex flex-col h-full hover:shadow-sm hover:border-primary/40">
              <CardHeader className="gap-3">
                <CardTitle className="text-xl">Become a pro</CardTitle>
                <CardDescription>
                  Grow your local business by connecting with nearby customers.
                </CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button
                  variant="outline"
                  className="hover:bg-accent"
                  onClick={() => navigate("/web-become-a-pro")}
                >
                  Get started
                </Button>
              </CardContent>
            </Card>
            <Card className="transition-colors flex flex-col h-full hover:shadow-sm hover:border-primary/40">
              <CardHeader className="gap-3">
                <CardTitle className="text-xl">Support</CardTitle>
                <CardDescription>
                  Get help with bookings and using LocalConnect.
                </CardDescription>
              </CardHeader>
              <CardContent className="mt-auto">
                <Button
                  variant="outline"
                  className="hover:bg-accent"
                  onClick={() => navigate("/web-support")}
                >
                  Get support
                </Button>
              </CardContent>
            </Card>
          </section>
          <section className="rounded-xl bg-muted/60 border border-border grid mt-10 p-6 gap-0 md:grid-cols-3">
            <div className="font-medium text-center text-foreground text-sm flex justify-center items-center">
              <span>Identity checked</span>
            </div>
            <div className="font-medium text-center text-foreground text-sm border-x-border border-t border-t-border border-b-border flex pt-4 justify-center items-center md:border-t-0 md:border-l md:pt-0 md:pl-6">
              <span>Clear pricing</span>
            </div>
            <div className="font-medium text-center text-foreground text-sm border-x-border border-t border-t-border border-b-border flex pt-4 justify-center items-center md:border-t-0 md:border-l md:pt-0 md:pl-6">
              <span>Your number stays private</span>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
