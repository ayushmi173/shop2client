import { useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  Globe,
  MapPin,
  Search,
  SearchX,
  Sparkles,
  Star,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  BadgeIcon,
  Button,
  ButtonIcon,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyMediaIcon,
  EmptyTitle,
  Field,
  FieldGroup,
  FieldLabel,
  InputGroup,
  InputGroupAddon,
  InputGroupAddonIcon,
  InputGroupInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Web-Search.screen.css";

export default function WebSearch() {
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
              <a href="#discover" className="font-medium text-primary text-sm">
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
        <main className="mx-auto px-8 pb-12 w-full max-w-7xl">
          <section className="pt-10">
            <h1 className="font-semibold text-4xl tracking-tight">
              Find trusted local pros
            </h1>
            <p className="text-muted-foreground text-lg mt-2">
              Verified help, right around the corner.
            </p>
          </section>
          <section className="rounded-xl bg-card border flex mt-8 p-6 flex-col gap-5">
            <InputGroup className="rounded-lg w-full h-12 min-w-0">
              <InputGroupAddon>
                <InputGroupAddonIcon
                  icon={Search}
                  className="text-muted-foreground size-5"
                />
              </InputGroupAddon>
              <InputGroupInput
                aria-label="Search local pros"
                placeholder="Plumber, electrician, cleaner…"
                defaultValue=""
              />
            </InputGroup>
            <div className="flex items-end gap-6">
              <div className="text-muted-foreground text-sm flex pb-3 items-center shrink-0 gap-2">
                <MapPin className="text-primary size-4" />
                <span>Indiranagar, Bengaluru</span>
              </div>
              <FieldGroup className="grid grow shrink gap-4 grid-cols-3 min-w-0 basis-[0%]">
                <Field>
                  <FieldLabel>Profession</FieldLabel>
                  <Select
                    defaultValue="All services"
                    items={[
                      { value: "All services", label: "All services" },
                      { value: "Plumber", label: "Plumber" },
                      { value: "Electrician", label: "Electrician" },
                      { value: "Home cleaner", label: "Home cleaner" },
                    ]}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="All services">All services</SelectItem>
                      <SelectItem value="Plumber">Plumber</SelectItem>
                      <SelectItem value="Electrician">Electrician</SelectItem>
                      <SelectItem value="Home cleaner">Home cleaner</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel>City</FieldLabel>
                  <Select
                    defaultValue="Bengaluru"
                    items={[{ value: "Bengaluru", label: "Bengaluru" }]}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Bengaluru">Bengaluru</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel>Rating</FieldLabel>
                  <Select
                    defaultValue="4.5+"
                    items={[
                      { value: "4.5+", label: "4.5+" },
                      { value: "4.0+", label: "4.0+" },
                      { value: "All ratings", label: "All ratings" },
                    ]}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="4.5+">4.5+</SelectItem>
                      <SelectItem value="4.0+">4.0+</SelectItem>
                      <SelectItem value="All ratings">All ratings</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </FieldGroup>
            </div>
          </section>
          <div className="grid mt-10 items-start gap-8 grid-cols-12">
            <section className="col-span-9">
              <div className="flex mb-5 justify-between items-center gap-4">
                <h2 className="font-semibold text-2xl tracking-tight">
                  Top rated near you
                </h2>
                <span className="text-right text-muted-foreground text-sm">
                  Sample professionals · results update with your filters
                </span>
              </div>
              <Empty media="icon" className="rounded-xl border hidden mb-5 p-6">
                <EmptyHeader>
                  <EmptyMedia>
                    <EmptyMediaIcon icon={SearchX} className="size-5" />
                  </EmptyMedia>
                  <EmptyTitle>No pros match those filters</EmptyTitle>
                  <EmptyDescription>
                    Try a service like plumber, electrician, or cleaner.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
              <div className="grid gap-5 grid-cols-3">
                <Card className="rounded-xl border p-0 overflow-hidden">
                  <img
                    src={
                      "https://images.unsplash.com/photo-1772233912621-f39626211d60?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwyfHxJbmRpYW4lMjBtYWxlJTIwcGx1bWJlciUyMHdvcmtpbmclMjBob21lJTIwcmVwYWlyfGVufDF8MXx8fDE3OTY1OTMzOTR8MA&ixlib=rb-4.1.0&q=80&w=1080"
                    }
                    alt="Aarav Singh"
                    data-photoid="aAMmjC4myFA"
                    data-authorname="Josip Ivanković"
                    data-authorurl="https://unsplash.com/@piak"
                    data-blurhash="LKG8im~UEMMxIVIrxDt8-;RiS5ae"
                    className="w-full h-44 object-cover"
                    onClick={() => navigate("/web-profile")}
                  />
                  <CardContent className="flex p-5 flex-col gap-3">
                    <Badge variant="secondary" className="gap-1 w-fit">
                      <BadgeIcon icon={BadgeCheck} className="size-4" />{" "}
                      Verified
                    </Badge>
                    <div>
                      <h3 className="font-semibold text-lg">Aarav Singh</h3>
                      <p className="text-muted-foreground text-sm">
                        Trusted plumber
                      </p>
                    </div>
                    <div className="text-sm flex items-center gap-1">
                      <Star className="fill-chart-3 text-chart-3 size-4" />
                      <span className="font-semibold">4.9</span>
                      <span className="text-muted-foreground">(184)</span>
                    </div>
                    <p className="font-semibold text-lg">₹650/hr</p>
                    <p className="text-muted-foreground text-sm">
                      Bengaluru · 1.2 km
                    </p>
                    <p className="font-medium text-accent-foreground text-sm">
                      Available today
                    </p>
                  </CardContent>
                </Card>
                <Card className="rounded-xl border p-0 overflow-hidden">
                  <img
                    src={
                      "https://images.unsplash.com/photo-1788855865596-6507bff9fa8b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHw1fHxlbGVjdHJpY2lhbiUyMHJlcGFpcmluZyUyMHdpcmluZyUyMGF0JTIwaG9tZXxlbnwxfDF8fHwxNzk2NTkzMzk3fDA&ixlib=rb-4.1.0&q=80&w=1080"
                    }
                    alt="Rohan Das"
                    data-photoid="4HjF7TNV1us"
                    data-authorname="Ewan Buck"
                    data-authorurl="https://unsplash.com/@e1buck"
                    data-blurhash="LRK9_CI^cZ?F~As:ENWCESt5t2Rm"
                    className="w-full h-44 object-cover"
                    onClick={() => navigate("/web-profile")}
                  />
                  <CardContent className="flex p-5 flex-col gap-3">
                    <Badge variant="secondary" className="gap-1 w-fit">
                      <BadgeIcon icon={BadgeCheck} className="size-4" />{" "}
                      Verified
                    </Badge>
                    <div>
                      <h3 className="font-semibold text-lg">Rohan Das</h3>
                      <p className="text-muted-foreground text-sm">
                        Verified electrician
                      </p>
                    </div>
                    <div className="text-sm flex items-center gap-1">
                      <Star className="fill-chart-3 text-chart-3 size-4" />
                      <span className="font-semibold">4.8</span>
                      <span className="text-muted-foreground">(126)</span>
                    </div>
                    <p className="font-semibold text-lg">₹550/hr</p>
                    <p className="text-muted-foreground text-sm">
                      Bengaluru · 2.4 km
                    </p>
                    <p className="font-medium text-accent-foreground text-sm">
                      Available 9:00 AM
                    </p>
                  </CardContent>
                </Card>
                <Card className="rounded-xl border p-0 overflow-hidden">
                  <img
                    src={
                      "https://images.unsplash.com/photo-1779595912252-53ffb2a484ea?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwyfHxJbmRpYW4lMjBmZW1hbGUlMjBob3VzZSUyMGNsZWFuZXIlMjBwcm9mZXNzaW9uYWwlMjBwb3J0cmFpdHxlbnwxfDF8fHwxNzk2NTkzMzk0fDA&ixlib=rb-4.1.0&q=80&w=1080"
                    }
                    alt="Meera Nair"
                    data-photoid="gT2EE7vj1hg"
                    data-authorname="Pranav Rasal"
                    data-authorurl="https://unsplash.com/@mrpranav87"
                    data-blurhash="L86aP3xu0fIVWXofoJWBE1Rj%1xa"
                    className="w-full h-44 object-cover"
                    onClick={() => navigate("/web-profile")}
                  />
                  <CardContent className="flex p-5 flex-col gap-3">
                    <Badge variant="secondary" className="gap-1 w-fit">
                      <BadgeIcon icon={BadgeCheck} className="size-4" />{" "}
                      Verified
                    </Badge>
                    <div>
                      <h3 className="font-semibold text-lg">Meera Nair</h3>
                      <p className="text-muted-foreground text-sm">
                        Verified home cleaner
                      </p>
                    </div>
                    <div className="text-sm flex items-center gap-1">
                      <Star className="fill-chart-3 text-chart-3 size-4" />
                      <span className="font-semibold">4.9</span>
                      <span className="text-muted-foreground">(98)</span>
                    </div>
                    <p className="font-semibold text-lg">₹400/hr</p>
                    <p className="text-muted-foreground text-sm">
                      Bengaluru · 1.8 km
                    </p>
                    <p className="font-medium text-accent-foreground text-sm">
                      Available today
                    </p>
                  </CardContent>
                </Card>
              </div>
              <div className="hidden mt-5 gap-5 grid-cols-3">
                <Card className="rounded-xl border p-0 overflow-hidden">
                  <img
                    src={
                      "https://images.unsplash.com/photo-1645597454479-14cb0e8bcabe?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwxfHxJbmRpYW4lMjBjYXJwZW50ZXIlMjBjcmFmdHNtYW4lMjB3b3JraW5nJTIwd29vZHxlbnwxfDF8fHwxNzk2NTkzNTQxfDA&ixlib=rb-4.1.0&q=80&w=1080"
                    }
                    alt="Neel Shah, carpenter"
                    data-photoid="rJ5CjvFxEFQ"
                    data-authorname="Ankit Manoharan"
                    data-authorurl="https://unsplash.com/@ankit_manoharan"
                    data-blurhash="LGA,F2-pRiIn0LWAa#t7E1E2t7xa"
                    className="w-full h-44 object-cover"
                    onClick={() => navigate("/web-profile")}
                  />
                  <CardContent className="flex p-5 flex-col gap-3">
                    <Badge variant="secondary" className="gap-1 w-fit">
                      <BadgeIcon icon={BadgeCheck} className="size-4" />{" "}
                      Verified
                    </Badge>
                    <h3 className="font-semibold text-lg">Neel Shah</h3>
                    <p className="text-muted-foreground text-sm">Carpenter</p>
                    <p className="font-semibold text-lg">₹700/hr</p>
                    <p className="text-muted-foreground text-sm">
                      Bengaluru · 3.1 km
                    </p>
                  </CardContent>
                </Card>
                <Card className="rounded-xl border p-0 overflow-hidden">
                  <img
                    src={
                      "https://images.unsplash.com/photo-1692900407481-b29ae1e6ed5e?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwzfHxhcHBsaWFuY2UlMjByZXBhaXIlMjB0ZWNobmljaWFuJTIwd2l0aCUyMHRvb2xzfGVufDF8MXx8fDE3OTY1OTM1NTB8MA&ixlib=rb-4.1.0&q=80&w=1080"
                    }
                    alt="Arjun Kumar, home repair technician"
                    data-photoid="GDwEaDB7FGc"
                    data-authorname="Juan Francisco Pineda Lopez"
                    data-authorurl="https://unsplash.com/@franckpl"
                    data-blurhash="LrLpp-krXTxDysw]axR*-oRkV@of"
                    className="w-full h-44 object-cover"
                    onClick={() => navigate("/web-profile")}
                  />
                  <CardContent className="flex p-5 flex-col gap-3">
                    <Badge variant="secondary" className="gap-1 w-fit">
                      <BadgeIcon icon={BadgeCheck} className="size-4" />{" "}
                      Verified
                    </Badge>
                    <h3 className="font-semibold text-lg">Arjun Kumar</h3>
                    <p className="text-muted-foreground text-sm">
                      Home repair technician
                    </p>
                    <p className="text-muted-foreground text-sm">
                      4.3 · 63 reviews
                    </p>
                    <p className="font-semibold text-lg">₹500/hr</p>
                    <p className="text-muted-foreground text-sm">
                      Bengaluru · 2.9 km
                    </p>
                  </CardContent>
                </Card>
              </div>
              <Button variant="outline" className="mt-6 w-full h-12">
                Load more pros
              </Button>
            </section>
            <aside className="flex flex-col gap-5 col-span-3">
              <Card className="rounded-xl">
                <CardHeader>
                  <CardTitle>Local pros, verified for peace of mind</CardTitle>
                  <CardDescription>
                    Identity and skill documents are checked before profiles go
                    live
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 grid-cols-2">
                  <div className="rounded-lg bg-muted p-4">
                    <p className="font-semibold text-xl">4.8</p>
                    <p className="text-muted-foreground text-sm mt-1">
                      average rating
                    </p>
                  </div>
                  <div className="rounded-lg bg-muted p-4">
                    <p className="font-semibold text-xl">2,400+</p>
                    <p className="text-muted-foreground text-sm mt-1">
                      completed jobs
                    </p>
                  </div>
                </CardContent>
              </Card>
              <Card id="support" className="rounded-xl">
                <CardHeader>
                  <CardTitle>Support</CardTitle>
                </CardHeader>
              </Card>
            </aside>
          </div>
          <section className="mt-10">
            <Accordion defaultValue={["verification"]}>
              <AccordionItem value="verification">
                <AccordionTrigger>How are pros verified?</AccordionTrigger>
                <AccordionContent>
                  Every professional completes identity and skill-document
                  checks before their profile is activated.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="payment">
                <AccordionTrigger>When do I pay?</AccordionTrigger>
                <AccordionContent>
                  You can contact a pro directly or confirm a booking. Any
                  estimate is shown before work begins.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </section>
        </main>
      </div>
    </div>
  );
}
