import {
  BadgeCheck,
  ChevronLeft,
  Globe,
  MapPin,
  Minus,
  Phone,
  Plus,
  Star,
} from "lucide-react";
import {
  Badge,
  BadgeIcon,
  Button,
  ButtonIcon,
  Calendar,
  Card,
  CardContent,
  Separator,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Book-Service.screen.css";

export default function BookService() {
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
          aria-label="Booking navigation"
          className="bg-background border-t-border border-r-border border-b border-b-border border-l-border flex relative px-4 justify-between items-center h-12"
        >
          <button
            type="button"
            aria-label="Back to Aarav’s profile"
            className="text-primary flex items-center gap-1 h-11"
          >
            <ChevronLeft className="size-5" />
            <span className="text-sm">Aarav’s profile</span>
          </button>
          <h1 className="font-semibold -translate-x-1/2 text-foreground text-base absolute left-1/2">
            Book service
          </h1>
          <div aria-hidden="true" className="w-16" />
        </header>
        <main className="flex px-4 pt-5 pb-6 flex-col gap-6">
          <Card className="shadow-xs rounded-xl border-border">
            <CardContent className="flex p-4 items-center gap-3">
              <img
                src={
                  "https://images.unsplash.com/photo-1772233912621-f39626211d60?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwyfHxJbmRpYW4lMjBtYWxlJTIwcGx1bWJlciUyMHdvcmtpbmclMjBob21lJTIwcmVwYWlyfGVufDF8MXx8fDE3OTY1OTMzOTR8MA&ixlib=rb-4.1.0&q=80&w=1080"
                }
                alt="Aarav Singh"
                data-photoid="aAMmjC4myFA"
                data-authorname="Josip Ivanković"
                data-authorurl="https://unsplash.com/@piak"
                data-blurhash="LKG8im~UEMMxIVIrxDt8-;RiS5ae"
                className="rounded-lg size-16 object-cover"
              />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-lg">Aarav Singh</h2>
                  <Badge
                    variant="secondary"
                    className="rounded-md text-xs px-2 py-1 gap-1"
                  >
                    <BadgeIcon icon={BadgeCheck} className="size-3.5" />
                    Verified
                  </Badge>
                </div>
                <div className="text-muted-foreground text-sm flex mt-1 items-center gap-1">
                  <Star className="fill-chart-3 text-chart-3 size-4" />
                  <span className="font-medium text-foreground">4.9</span>
                  <span>(184)</span>
                  <span className="px-1">·</span>
                  <span>₹650/hr</span>
                </div>
              </div>
            </CardContent>
          </Card>
          <section
            aria-labelledby="choose-date"
            className="flex flex-col gap-3"
          >
            <h2 id="choose-date" className="font-semibold text-lg">
              Choose a date
            </h2>
            <Card className="shadow-xs rounded-xl border-border">
              <CardContent className="p-3">
                <Calendar
                  mode="single"
                  selected={new Date(2026, 5, 18)}
                  defaultMonth={new Date(2026, 5, 1)}
                  className="mx-auto"
                />
              </CardContent>
            </Card>
          </section>
          <section aria-labelledby="pick-time" className="flex flex-col gap-3">
            <h2 id="pick-time" className="font-semibold text-lg">
              Pick a start time
            </h2>
            <div className="grid gap-2 grid-cols-3">
              <Button
                variant="outline"
                className="rounded-lg text-sm px-2 h-11"
              >
                9:00 AM
              </Button>
              <Button
                variant="outline"
                className="rounded-lg text-sm px-2 h-11"
              >
                11:30 AM
              </Button>
              <Button
                variant="outline"
                className="rounded-lg text-sm px-2 h-11"
              >
                2:00 PM
              </Button>
            </div>
          </section>
          <section
            aria-label="Service duration"
            className="flex justify-between items-center gap-4"
          >
            <div>
              <h2 className="font-semibold text-base">Service duration</h2>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                aria-label="Decrease duration"
                className="rounded-lg size-11"
              >
                <ButtonIcon icon={Minus} className="size-4" />
              </Button>
              <span className="font-medium text-center text-sm min-w-16">
                2 hours
              </span>
              <Button
                variant="outline"
                size="icon"
                aria-label="Increase duration"
                className="rounded-lg size-11"
              >
                <ButtonIcon icon={Plus} className="size-4" />
              </Button>
            </div>
          </section>
          <Card className="shadow-xs rounded-xl border-border">
            <CardContent className="flex p-4 flex-col gap-3">
              <h2 className="font-semibold text-lg">Price estimate</h2>
              <div className="text-muted-foreground text-sm flex justify-between items-center gap-4">
                <span>Labour</span>
                <span className="text-right">₹650 × 2 hours = ₹1,300</span>
              </div>
              <div className="text-muted-foreground text-sm flex justify-between items-center">
                <span>Platform fee</span>
                <span>₹0</span>
              </div>
              <Separator />
              <div className="rounded-lg bg-muted flex p-3 justify-between items-center gap-2">
                <span className="font-medium text-sm">
                  Amount held securely
                </span>
                <span className="font-semibold text-lg">₹1,300</span>
              </div>
              <p className="text-muted-foreground text-xs">
                No payment is released until the job is complete.
              </p>
            </CardContent>
          </Card>
          <Card className="shadow-xs rounded-xl bg-muted/50 border-border">
            <CardContent className="flex p-4 justify-between items-center gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <MapPin className="text-muted-foreground mt-0.5 shrink-0 size-4" />
                <p className="text-sm leading-5">
                  12, 5th Main Road, Indiranagar, Bengaluru
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="text-primary shrink-0"
              >
                Change
              </Button>
            </CardContent>
          </Card>
        </main>
        <div className="bg-background border-x-border border-t border-t-border border-b-border flex sticky bottom-0 p-4 flex-col gap-2">
          <a
            href="tel:+919876543210"
            aria-label="Call Aarav directly at +91 98765 43210"
            className="font-semibold rounded-lg text-primary text-base border border-primary flex justify-center items-center gap-2 w-full h-12"
          >
            <Phone className="size-4" />
            Call Aarav · +91 98765 43210
          </a>
          <p className="text-center text-muted-foreground text-xs">
            Speak directly — no booking payment needed
          </p>
          <Button className="font-semibold rounded-lg text-base w-full h-12">
            Confirm booking · ₹1,300
          </Button>
        </div>
      </div>
    </div>
  );
}
