import { useNavigate } from "react-router-dom";
import { Globe, Sparkles } from "lucide-react";
import {
  Alert,
  AlertDescription,
  Avatar,
  AvatarImage,
  Badge,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Button,
  ButtonIcon,
  Calendar,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Separator,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Web-Profile.screen.css";

export default function WebProfile() {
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
        <main className="mx-auto px-8 py-10 w-full max-w-7xl">
          <div className="flex flex-col gap-8">
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink
                    href="#discover"
                    onClick={() => navigate("/web-search")}
                  >
                    Discover
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbLink
                    href="#plumbers"
                    onClick={() => navigate("/web-search")}
                  >
                    Plumbers
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Aarav Singh</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="font-semibold text-2xl">Worker profile</h1>
            <div className="grid items-start gap-8 grid-cols-5">
              <div className="flex flex-col gap-6 col-span-3">
                <Card className="shadow-xs border-border/70">
                  <CardContent className="flex flex-col gap-6">
                    <div className="flex items-center gap-6">
                      <Avatar size="lg" className="size-24">
                        <AvatarImage
                          src={
                            "https://images.unsplash.com/photo-1772233912621-f39626211d60?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwyfHxJbmRpYW4lMjBtYWxlJTIwcGx1bWJlciUyMHdvcmtpbmclMjBob21lJTIwcmVwYWlyfGVufDF8MXx8fDE3OTY1OTMzOTR8MA&ixlib=rb-4.1.0&q=80&w=1080"
                          }
                          alt="Aarav Singh"
                          data-photoid="aAMmjC4myFA"
                          data-authorname="Josip Ivanković"
                          data-authorurl="https://unsplash.com/@piak"
                          data-blurhash="LKG8im~UEMMxIVIrxDt8-;RiS5ae"
                        />
                      </Avatar>
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center gap-3">
                          <h2 className="font-semibold text-2xl">
                            Aarav Singh
                          </h2>
                          <Badge variant="secondary">VERIFIED</Badge>
                        </div>
                        <p className="text-muted-foreground">
                          Plumber · 7 years experience · Bengaluru
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="secondary">Top rated</Badge>
                          <Badge variant="secondary">Identity verified</Badge>
                          <Badge variant="secondary">On time</Badge>
                        </div>
                      </div>
                    </div>
                    <div className="border-t grid pt-6 gap-4 grid-cols-3">
                      <div className="rounded-lg bg-muted/50 flex py-4 flex-col items-center gap-1">
                        <span className="font-semibold text-xl">4.9</span>
                        <span className="text-muted-foreground text-sm">
                          184 reviews
                        </span>
                      </div>
                      <div className="rounded-lg bg-muted/50 flex py-4 flex-col items-center gap-1">
                        <span className="font-semibold text-xl">184</span>
                        <span className="text-muted-foreground text-sm">
                          Jobs completed
                        </span>
                      </div>
                      <div className="rounded-lg bg-muted/50 flex py-4 flex-col items-center gap-1">
                        <span className="font-semibold text-xl">₹650</span>
                        <span className="text-muted-foreground text-sm">
                          per hour
                        </span>
                      </div>
                    </div>
                    <p className="text-muted-foreground text-sm">
                      Minimum charge ₹500
                    </p>
                  </CardContent>
                </Card>
                <Card className="shadow-xs border-border/70">
                  <CardHeader>
                    <CardTitle>About Aarav</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground leading-6">
                      Reliable plumbing repairs, installations and emergency
                      fixes. I bring the right tools, explain the work clearly,
                      and leave your space tidy.
                    </p>
                  </CardContent>
                </Card>
                <Card className="shadow-xs border-border/70">
                  <CardHeader>
                    <CardTitle>Documents verified</CardTitle>
                  </CardHeader>
                  <CardContent className="flex pb-6 flex-col gap-3">
                    <div className="border-t flex pt-4 justify-between items-center gap-4">
                      <span className="font-medium text-sm">Identity</span>
                      <span className="text-primary text-sm">Verified</span>
                    </div>
                    <div className="border-t flex pt-4 justify-between items-center gap-4">
                      <span className="font-medium whitespace-nowrap text-sm">
                        Skill certificate
                      </span>
                      <span className="text-primary text-sm">Verified</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
              <Card className="shadow-xs border-border/70 col-span-2">
                <CardContent className="flex flex-col gap-6">
                  <div className="flex items-baseline gap-2">
                    <span className="font-semibold text-2xl">₹650</span>
                    <span className="text-muted-foreground">/ hour</span>
                  </div>
                  <div className="text-sm flex flex-col gap-2">
                    <p className="text-muted-foreground">Minimum charge ₹500</p>
                    <p>
                      <span className="font-semibold">184</span>
                      <span className="text-muted-foreground">
                        jobs completed
                      </span>
                    </p>
                  </div>
                  <Separator />
                  <div className="flex flex-col gap-4">
                    <h2 className="font-semibold">Availability</h2>
                    <Calendar
                      mode="single"
                      selected={new Date(2026, 5, 18)}
                      defaultMonth={new Date(2026, 5, 1)}
                    />
                    <Tabs defaultValue="9:00 AM">
                      <TabsList className="grid grid-cols-3 w-full">
                        <TabsTrigger value="9:00 AM">9:00 AM</TabsTrigger>
                        <TabsTrigger value="11:30 AM">11:30 AM</TabsTrigger>
                        <TabsTrigger value="2:00 PM">2:00 PM</TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>
                  <div className="flex flex-col gap-3">
                    <Button
                      size="lg"
                      className="w-full"
                      onClick={() => navigate("/web-booking")}
                    >
                      Book Aarav
                    </Button>
                    <Button variant="secondary" size="lg" className="w-full">
                      Message
                    </Button>
                  </div>
                  <Alert className="hidden">
                    <AlertDescription />
                  </Alert>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
