import { useNavigate } from "react-router-dom";
import {
  BriefcaseBusiness,
  Globe,
  Headset,
  ListChecks,
  Sparkles,
} from "lucide-react";
import { Alert, AlertDescription, Button } from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Welcome.screen.css";

export default function Welcome() {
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
        <main className="flex px-5 pb-8 flex-col gap-5">
          <img
            alt="A welcoming homeowner meeting local professionals outside an apartment"
            src="/assets/generated/344d55cd-4d24-4a7e-a1bb-39e37681af07.jpg"
            className="rounded-xl w-full h-48 object-cover object-center"
          />
          <section className="flex flex-col gap-3">
            <p className="font-semibold text-primary text-xs tracking-wide">
              INDIRANAGAR · BENGALURU
            </p>
            <h1 className="font-semibold text-3xl tracking-tight">
              Trusted help, right at home.
            </h1>
            <p className="text-muted-foreground text-sm leading-6">
              Book verified local professionals, message or call directly, and
              know what to expect.
            </p>
          </section>
          <div className="flex flex-col gap-3">
            <Button
              size="lg"
              aria-label="Find a professional"
              className="w-full"
              onClick={() => navigate("/worker-search")}
            >
              Find a professional
            </Button>
            <Button
              size="lg"
              variant="outline"
              aria-label="Create an account"
              className="w-full"
              onClick={() => navigate("/create-account")}
            >
              Create an account
            </Button>
            <Button
              variant="link"
              aria-label="Already have an account? Sign in"
              className="w-full"
              onClick={() => navigate("/sign-in")}
            >
              Already have an account? Sign in
            </Button>
          </div>
          <Alert className="hidden">
            <AlertDescription />
          </Alert>
          <section className="grid gap-3 grid-cols-1">
            <Button
              variant="outline"
              aria-label="How it works"
              className="rounded-xl bg-card p-4 justify-start w-full h-fit min-h-20"
              onClick={() => navigate("/how-it-works")}
            >
              <span className="text-left flex items-center gap-3 w-full">
                <ListChecks className="text-primary shrink-0 size-5" />
                <span className="flex flex-col items-start gap-1 min-w-0">
                  <span className="font-semibold text-sm">How it works</span>
                  <span className="font-normal text-muted-foreground text-xs">
                    A simple 3-step guide
                  </span>
                </span>
              </span>
            </Button>
            <Button
              variant="outline"
              aria-label="Become a pro"
              className="rounded-xl bg-card p-4 justify-start w-full h-fit min-h-20"
              onClick={() => navigate("/become-a-pro")}
            >
              <span className="text-left flex items-center gap-3 w-full">
                <BriefcaseBusiness className="text-primary shrink-0 size-5" />
                <span className="flex flex-col items-start gap-1 min-w-0">
                  <span className="font-semibold text-sm">Become a pro</span>
                  <span className="font-normal text-muted-foreground text-xs">
                    Grow your local business
                  </span>
                </span>
              </span>
            </Button>
            <Button
              variant="outline"
              aria-label="Support"
              className="rounded-xl bg-card p-4 justify-start w-full h-fit min-h-20"
              onClick={() => navigate("/support-center")}
            >
              <span className="text-left flex items-center gap-3 w-full">
                <Headset className="text-primary shrink-0 size-5" />
                <span className="flex flex-col items-start gap-1 min-w-0">
                  <span className="font-semibold text-sm">Support</span>
                  <span className="font-normal text-muted-foreground text-xs">
                    We’re here to help
                  </span>
                </span>
              </span>
            </Button>
          </section>
          <p className="text-center text-muted-foreground text-sm">
            Safe, clear, local.
          </p>
        </main>
      </div>
    </div>
  );
}
