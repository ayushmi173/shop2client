import { useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  ChevronRight,
  Globe,
  LockKeyhole,
  MapPin,
  Minus,
  Phone,
  Plus,
  Sparkles,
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
import "./Web-Booking.screen.css";

export default function WebBooking() {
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
            <nav
              aria-label="Main navigation"
              className="flex items-center gap-8"
            >
              <a
                href="#discover"
                className="font-medium text-primary text-sm"
                onClick={() => navigate("/web-search")}
              >
                Discover
              </a>
              <a
                href="#how-it-works"
                className="font-medium text-muted-foreground text-sm"
                onClick={() => navigate("/web-how-it-works")}
              >
                How it works
              </a>
              <a
                href="#become-a-pro"
                className="font-medium text-muted-foreground text-sm"
                onClick={() => navigate("/web-become-a-pro")}
              >
                Become a pro
              </a>
              <a
                href="#support"
                className="font-medium text-muted-foreground text-sm"
                onClick={() => navigate("/web-support")}
              >
                Support
              </a>
            </nav>
            <div className="flex items-center gap-6">
              <a
                href="#sign-in"
                className="font-medium text-foreground text-sm"
                onClick={() => navigate("/web-sign-in")}
              >
                Sign in
              </a>
              <a
                href="#get-started"
                className="font-semibold rounded-md bg-primary text-primary-foreground text-sm px-5 py-2.5"
                onClick={() => navigate("/web-sign-up")}
              >
                Get started
              </a>
            </div>
          </div>
        </header>
        <main className="mx-auto p-8 w-full max-w-7xl">
          <nav
            aria-label="Breadcrumb"
            className="text-sm flex mb-6 items-center gap-2"
          >
            <a
              href="#discover"
              className="text-muted-foreground"
              onClick={() => navigate("/web-search")}
            >
              Discover
            </a>
            <ChevronRight className="text-muted-foreground size-4" />
            <a
              href="#aarav-singh"
              className="text-muted-foreground"
              onClick={() => navigate("/web-profile")}
            >
              Aarav Singh
            </a>
            <ChevronRight className="text-muted-foreground size-4" />
            <span className="font-medium text-foreground">Book service</span>
          </nav>
          <div className="mb-8">
            <h1 className="font-semibold text-3xl tracking-tight">
              Book your service
            </h1>
            <p className="text-muted-foreground mt-2">
              Choose a time that works for you.
            </p>
          </div>
          <div className="grid items-start gap-8 grid-cols-12">
            <div className="flex flex-col gap-6 col-span-7">
              <Card className="shadow-none rounded-xl border-border">
                <CardContent className="flex p-5 items-center gap-4">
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
                      <h2 className="font-semibold text-base">Aarav Singh</h2>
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
                <Card className="shadow-none rounded-xl border-border">
                  <CardContent className="flex p-5 justify-center">
                    <Calendar
                      mode="single"
                      selected={new Date(2026, 5, 18)}
                      defaultMonth={new Date(2026, 5, 1)}
                    />
                  </CardContent>
                </Card>
              </section>
              <section
                aria-labelledby="pick-time"
                className="flex flex-col gap-3"
              >
                <h2 id="pick-time" className="font-semibold text-lg">
                  Pick a start time
                </h2>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="font-medium rounded-lg text-sm border flex-1 h-11"
                  >
                    9:00 AM
                  </Button>
                  <Button
                    variant="outline"
                    className="font-medium rounded-lg text-sm border flex-1 h-11"
                  >
                    11:30 AM
                  </Button>
                  <Button
                    variant="outline"
                    className="font-medium rounded-lg text-sm border flex-1 h-11"
                  >
                    2:00 PM
                  </Button>
                </div>
              </section>
              <section
                aria-label="Service duration"
                className="flex justify-between items-center gap-4"
              >
                <h2 className="font-semibold text-lg">Service duration</h2>
                <div className="flex items-center gap-4">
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
              <Card className="shadow-none rounded-xl border-border">
                <CardContent className="flex p-5 justify-between items-center gap-4">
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
            </div>
            <aside className="flex flex-col gap-4 col-span-5">
              <Card className="shadow-sm rounded-xl border-border sticky top-6">
                <CardContent className="flex p-6 flex-col gap-5">
                  <h2 className="font-semibold text-xl">Price estimate</h2>
                  <div className="text-muted-foreground text-sm flex justify-between items-center gap-4">
                    <span>Labour</span>
                    <span>₹650 × 2 hours = ₹1,300</span>
                  </div>
                  <div className="text-muted-foreground text-sm flex justify-between items-center gap-4">
                    <span>Platform fee</span>
                    <span>₹0</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between items-center gap-4">
                    <span className="font-medium text-sm">
                      Amount held securely
                    </span>
                    <span className="font-semibold text-xl">₹1,300</span>
                  </div>
                  <p className="text-muted-foreground text-sm">
                    No payment is released until the job is complete.
                  </p>
                  <Button className="font-semibold rounded-lg text-base w-full h-12">
                    Confirm booking · ₹1,300
                  </Button>
                  <a
                    aria-label="Call Aarav directly at +91 98765 43210"
                    href="tel:+919876543210"
                    className="font-semibold rounded-lg text-foreground text-base border border-border flex justify-center items-center gap-2 w-full h-12"
                    onClick={() => navigate("/support-center")}
                  >
                    <Phone className="text-muted-foreground size-4" />
                    Call Aarav · +91 98765 43210
                  </a>
                  <p className="text-center text-muted-foreground text-xs">
                    Speak directly — no booking payment needed
                  </p>
                </CardContent>
              </Card>
              <div className="text-muted-foreground text-sm flex items-center gap-2">
                <LockKeyhole className="shrink-0 size-4" />
                <span>Secure payment</span>
              </div>
              <p className="text-muted-foreground text-sm">
                Need help?{" "}
                <a href="#support" className="font-medium text-primary">
                  Contact support
                </a>
              </p>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}
