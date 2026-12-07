import { useNavigate } from "react-router-dom";
import { Globe, Sparkles } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./How-It-Works.screen.css";

export default function HowItWorks() {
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
        <main className="flex mx-auto px-5 pt-2 pb-12 flex-col gap-5 w-full max-w-xl">
          <div className="grid items-center grid-cols-3">
            <Button
              variant="ghost"
              size="sm"
              aria-label="Back to welcome"
              className="px-2 w-fit"
              onClick={() => navigate("/welcome")}
            >
              Back
            </Button>
            <h2 className="font-semibold text-center text-foreground text-base">
              How it works
            </h2>
            <span />
          </div>
          <section className="flex flex-col gap-3">
            <h1 className="font-semibold text-3xl tracking-tight">
              Good help, made simple.
            </h1>
            <p className="text-muted-foreground text-base">
              From finding a local expert to getting the work done.
            </p>
          </section>
          <Tabs defaultValue="customer">
            <TabsList className="rounded-lg bg-muted grid p-1 grid-cols-2 w-full">
              <TabsTrigger value="customer" className="rounded-md text-sm py-2">
                Customer
              </TabsTrigger>
              <TabsTrigger
                value="professional"
                className="rounded-md text-sm py-2"
              >
                Professional
              </TabsTrigger>
            </TabsList>
            <TabsContent value="customer" className="mt-4">
              <div className="flex flex-col gap-3">
                <Card className="shadow-xs rounded-xl bg-card border p-4">
                  <CardContent className="flex p-0 gap-4">
                    <span className="font-semibold rounded-full bg-accent text-accent-foreground text-sm flex justify-center items-center shrink-0 size-9">
                      1
                    </span>
                    <div className="flex flex-col gap-1">
                      <h3 className="font-semibold text-base">
                        Find someone nearby
                      </h3>
                      <p className="text-muted-foreground text-sm">
                        Search verified pros in Indiranagar and compare ratings,
                        availability and starting prices.
                      </p>
                    </div>
                  </CardContent>
                </Card>
                <Card className="shadow-xs rounded-xl bg-card border p-4">
                  <CardContent className="flex p-0 gap-4">
                    <span className="font-semibold rounded-full bg-accent text-accent-foreground text-sm flex justify-center items-center shrink-0 size-9">
                      2
                    </span>
                    <div className="flex flex-col gap-1">
                      <h3 className="font-semibold text-base">
                        Connect your way
                      </h3>
                      <p className="text-muted-foreground text-sm">
                        Send a message, call directly, or choose a convenient
                        booking time.
                      </p>
                    </div>
                  </CardContent>
                </Card>
                <Card className="shadow-xs rounded-xl bg-card border p-4">
                  <CardContent className="flex p-0 gap-4">
                    <span className="font-semibold rounded-full bg-accent text-accent-foreground text-sm flex justify-center items-center shrink-0 size-9">
                      3
                    </span>
                    <div className="flex flex-col gap-1">
                      <h3 className="font-semibold text-base">
                        Agree before work starts
                      </h3>
                      <p className="text-muted-foreground text-sm">
                        Discuss the job and confirm the price directly with your
                        professional.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
            <TabsContent value="professional" className="mt-4">
              <div className="flex flex-col gap-3">
                <Card className="shadow-xs rounded-xl bg-card border p-4">
                  <CardContent className="flex p-0 gap-4">
                    <span className="font-semibold rounded-full bg-accent text-accent-foreground text-sm flex justify-center items-center shrink-0 size-9">
                      1
                    </span>
                    <div className="flex flex-col gap-1">
                      <h3 className="font-semibold text-base">
                        Create your profile
                      </h3>
                      <p className="text-muted-foreground text-sm">
                        Create a profile that highlights your services, skills
                        and the areas you serve.
                      </p>
                    </div>
                  </CardContent>
                </Card>
                <Card className="shadow-xs rounded-xl bg-card border p-4">
                  <CardContent className="flex p-0 gap-4">
                    <span className="font-semibold rounded-full bg-accent text-accent-foreground text-sm flex justify-center items-center shrink-0 size-9">
                      2
                    </span>
                    <div className="flex flex-col gap-1">
                      <h3 className="font-semibold text-base">
                        Complete identity checks
                      </h3>
                      <p className="text-muted-foreground text-sm">
                        Complete identity checks to help customers feel
                        confident connecting with you.
                      </p>
                    </div>
                  </CardContent>
                </Card>
                <Card className="shadow-xs rounded-xl bg-card border p-4">
                  <CardContent className="flex p-0 gap-4">
                    <span className="font-semibold rounded-full bg-accent text-accent-foreground text-sm flex justify-center items-center shrink-0 size-9">
                      3
                    </span>
                    <div className="flex flex-col gap-1">
                      <h3 className="font-semibold text-base">
                        Receive local requests
                      </h3>
                      <p className="text-muted-foreground text-sm">
                        Receive requests from nearby customers and respond to
                        the ones that fit your services.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
          <div className="rounded-xl bg-muted text-muted-foreground text-sm border border-border p-4">
            No booking payment required to make a direct call.
          </div>
          <div className="flex flex-col gap-3">
            <Button
              className="w-full"
              onClick={() => navigate("/worker-search")}
            >
              Explore local pros
            </Button>
            <p className="text-center text-muted-foreground text-sm hidden">
              Welcome page selected.
            </p>
            <p className="text-center text-muted-foreground text-sm hidden">
              Ready to explore local pros.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
