import { ClipboardCheck, MessageCircle, ShieldCheck } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  Field,
  FieldGroup,
  FieldLabel,
  Input,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Coming-Soon.screen.css";

export default function ComingSoon() {
  return (
    <div data-appearance="light">
      <div className="bg-background text-foreground w-full h-fit h-fit min-h-screen w-screen min-w-screen max-w-screen overflow-visible">
        <div className="flex flex-col min-h-screen">
          <main className="flex mx-auto p-8 flex-col justify-center flex-1 gap-8 w-full max-w-7xl">
            <section className="grid items-center gap-8 grid-cols-2">
              <div className="flex flex-col gap-6">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-xl tracking-tight">
                    LocalConnect
                  </span>
                  <div className="rounded-lg bg-card border flex p-1 items-center gap-1">
                    <Button variant="ghost" size="sm" className="px-3 h-8">
                      English
                    </Button>
                    <Button variant="ghost" size="sm" className="px-3 h-8">
                      हिन्दी
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col gap-4">
                  <p className="font-medium uppercase text-primary text-sm tracking-wide">
                    COMING SOON TO BENGALURU
                  </p>
                  <h1 className="font-semibold text-4xl tracking-tight">
                    Trusted help is closer than you think.
                  </h1>
                  <p className="text-muted-foreground text-lg">
                    LocalConnect is bringing verified home-service professionals
                    closer to your neighborhood. We’re getting ready to launch
                    in Indiranagar.
                  </p>
                </div>
                <Card className="rounded-xl">
                  <CardContent className="flex flex-col gap-4">
                    <FieldGroup>
                      <Field>
                        <FieldLabel htmlFor="email">Email</FieldLabel>
                        <Input id="email" type="email" defaultValue="" />
                      </Field>
                    </FieldGroup>
                    <Button>Notify me at launch</Button>
                    <p className="text-destructive text-sm hidden">
                      Please enter your email address.
                    </p>
                    <p className="text-muted-foreground text-sm hidden">
                      This is a visual prototype. No emails are sent or stored.
                    </p>
                    <p className="text-muted-foreground text-sm">
                      No launch date announced yet · No spam
                    </p>
                  </CardContent>
                </Card>
              </div>
              <div className="rounded-xl relative aspect-square overflow-hidden">
                <img
                  src="/assets/generated/344d55cd-4d24-4a7e-a1bb-39e37681af07.jpg"
                  alt="A homeowner meeting local professionals outside an apartment"
                  className="size-full object-cover"
                />
                <div className="bg-linear-to-t from-black/70 via-black/30 to-transparent absolute inset-x-0 bottom-0 px-6 pt-12 pb-6">
                  <p className="font-medium text-white text-lg">
                    Local help. More peace of mind.
                  </p>
                </div>
              </div>
            </section>
            <section className="grid gap-4 grid-cols-3">
              <div className="rounded-lg bg-card border flex p-4 items-center gap-3">
                <ShieldCheck className="text-primary size-5" />
                <p className="font-medium">Verified professionals</p>
              </div>
              <div className="rounded-lg bg-card border flex p-4 items-center gap-3">
                <MessageCircle className="text-primary size-5" />
                <p className="font-medium">Talk directly</p>
              </div>
              <div className="rounded-lg bg-card border flex p-4 items-center gap-3">
                <ClipboardCheck className="text-primary size-5" />
                <p className="font-medium">Clear expectations</p>
              </div>
            </section>
          </main>
          <footer className="border-t">
            <div className="text-muted-foreground text-sm flex mx-auto px-8 py-4 justify-between items-center w-full max-w-7xl">
              <span className="font-medium text-foreground">LocalConnect</span>
              <span>Made for neighborhoods like Indiranagar.</span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
