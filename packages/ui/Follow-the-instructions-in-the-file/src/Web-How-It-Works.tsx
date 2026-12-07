import { useNavigate } from "react-router-dom";
import { Sparkles } from "lucide-react";
import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardContent,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Web-How-It-Works.screen.css";

export default function WebHowItWorks() {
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
                aria-current="page"
                className="font-medium text-primary text-sm"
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
        <main id="how-it-works" className="mx-auto px-8 py-12 max-w-6xl">
          <section className="text-center flex mx-auto flex-col items-center max-w-5xl">
            <p className="font-semibold text-primary text-sm tracking-wider">
              A CLEARER WAY TO GET THINGS DONE
            </p>
            <h1 className="font-semibold text-foreground text-4xl tracking-tight mt-4">
              Good help, made simple.
            </h1>
            <p className="text-muted-foreground text-lg mt-4 max-w-2xl">
              A simple, transparent way to connect with trusted local help—from
              the first search to agreeing on the work.
            </p>
            <Tabs className="mt-8 w-full" defaultValue="customer">
              <TabsList className="rounded-lg bg-muted border border-border grid mx-auto p-1 grid-cols-2 w-full max-w-md">
                <TabsTrigger value="customer" className="rounded-md">
                  Customer
                </TabsTrigger>
                <TabsTrigger value="professional" className="rounded-md">
                  Professional
                </TabsTrigger>
              </TabsList>
              <TabsContent value="customer" className="mt-8">
                <div className="text-left grid gap-6 grid-cols-3">
                  <Card className="shadow-xs bg-card border-border h-full">
                    <CardContent className="pt-6">
                      <p className="font-semibold rounded-md bg-primary/10 text-primary text-sm inline-block px-2 py-1">
                        01
                      </p>
                      <h2 className="font-semibold text-xl mt-4">
                        Find a nearby professional
                      </h2>
                      <p className="text-muted-foreground mt-3">
                        Compare verified professionals and their rates.
                      </p>
                    </CardContent>
                  </Card>
                  <Card className="shadow-xs bg-card border-border h-full">
                    <CardContent className="pt-6">
                      <p className="font-semibold rounded-md bg-primary/10 text-primary text-sm inline-block px-2 py-1">
                        02
                      </p>
                      <h2 className="font-semibold text-xl mt-4">
                        Connect or book
                      </h2>
                      <p className="text-muted-foreground mt-3">
                        Message or call, or book a time that works for you.
                      </p>
                    </CardContent>
                  </Card>
                  <Card className="shadow-xs bg-card border-border h-full">
                    <CardContent className="pt-6">
                      <p className="font-semibold rounded-md bg-primary/10 text-primary text-sm inline-block px-2 py-1">
                        03
                      </p>
                      <h2 className="font-semibold text-xl mt-4">
                        Agree before work begins
                      </h2>
                      <p className="text-muted-foreground mt-3">
                        Agree on the job and price with your professional before
                        work starts.
                      </p>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
              <TabsContent value="professional" className="mt-8">
                <div className="text-left grid gap-6 grid-cols-3">
                  <Card className="shadow-xs bg-card border-border h-full">
                    <CardContent className="pt-6">
                      <p className="font-semibold rounded-md bg-primary/10 text-primary text-sm inline-block px-2 py-1">
                        01
                      </p>
                      <h2 className="font-semibold text-xl mt-4">
                        Create your profile
                      </h2>
                      <p className="text-muted-foreground mt-3">
                        Introduce your services to people nearby.
                      </p>
                    </CardContent>
                  </Card>
                  <Card className="shadow-xs bg-card border-border h-full">
                    <CardContent className="pt-6">
                      <p className="font-semibold rounded-md bg-primary/10 text-primary text-sm inline-block px-2 py-1">
                        02
                      </p>
                      <h2 className="font-semibold text-xl mt-4">
                        Complete your checks
                      </h2>
                      <p className="text-muted-foreground mt-3">
                        Complete identity and skill checks to build trust.
                      </p>
                    </CardContent>
                  </Card>
                  <Card className="shadow-xs bg-card border-border h-full">
                    <CardContent className="pt-6">
                      <p className="font-semibold rounded-md bg-primary/10 text-primary text-sm inline-block px-2 py-1">
                        03
                      </p>
                      <h2 className="font-semibold text-xl mt-4">
                        Set your schedule and rates
                      </h2>
                      <p className="text-muted-foreground mt-3">
                        Receive local requests that fit your availability. Work
                        is not guaranteed.
                      </p>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
            </Tabs>
            <div className="rounded-lg bg-muted text-muted-foreground text-sm border mt-8 px-6 py-4 w-full max-w-2xl">
              Direct calls don’t require booking payment.
            </div>
            <Button className="mt-6" onClick={() => navigate("/web-search")}>
              Find a professional
            </Button>
            <Alert className="text-left hidden mt-4 w-full max-w-2xl">
              <AlertDescription />
            </Alert>
          </section>
        </main>
      </div>
    </div>
  );
}
