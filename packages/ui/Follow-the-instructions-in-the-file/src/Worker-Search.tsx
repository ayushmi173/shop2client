import { useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  Bell,
  CalendarDays,
  Globe,
  Heart,
  MapPin,
  Search,
  SearchX,
  Star,
  UserRound,
} from "lucide-react";
import {
  Badge,
  BadgeIcon,
  Button,
  ButtonIcon,
  Card,
  CardContent,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyMediaIcon,
  EmptyTitle,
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
import "./Worker-Search.screen.css";

export default function WorkerSearch() {
  const navigate = useNavigate();
  return (
    <div data-appearance="light">
      <div className="bg-background text-foreground flex flex-col w-full h-fit min-h-screen h-fit min-h-screen w-screen min-w-screen max-w-screen overflow-visible">
        <div className="flex px-4 pt-2 justify-end">
          <Button variant="ghost" size="sm" aria-label="Change language">
            <ButtonIcon icon={Globe} className="size-4" />
            English
          </Button>
        </div>
        <div className="px-4 pb-6 grow shrink basis-[0%] overflow-y-auto">
          <header className="flex py-3 justify-between items-center">
            <span className="font-semibold text-lg tracking-tight">
              LocalConnect
            </span>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Notifications"
              className="size-11"
            >
              <ButtonIcon icon={Bell} className="size-5" />
            </Button>
          </header>
          <section className="pt-3">
            <h1 className="font-semibold text-3xl tracking-tight">
              Find trusted local pros
            </h1>
            <p className="text-muted-foreground text-sm mt-2">
              Verified help, right around the corner.
            </p>
          </section>
          <div className="flex mt-5 items-center gap-2">
            <InputGroup className="rounded-lg grow shrink h-12 basis-[0%]">
              <InputGroupAddon>
                <InputGroupAddonIcon
                  icon={Search}
                  className="text-muted-foreground size-5"
                />
              </InputGroupAddon>
              <InputGroupInput
                defaultValue=""
                placeholder="Plumber, electrician, cleaner…"
              />
            </InputGroup>
            <Button
              size="icon"
              variant="outline"
              aria-label="Choose location"
              className="shrink-0 size-12"
            >
              <ButtonIcon icon={MapPin} className="size-5" />
            </Button>
          </div>
          <div className="text-muted-foreground text-sm flex mt-3 items-center gap-2">
            <MapPin className="text-primary size-4" />
            <span>Indiranagar, Bengaluru</span>
          </div>
          <div className="grid mt-4 gap-2 grid-cols-3">
            <Select
              defaultValue="All services"
              items={[
                { value: "All services", label: "All services" },
                { value: "Plumber", label: "Plumber" },
                { value: "Electrician", label: "Electrician" },
                { value: "Home cleaner", label: "Home cleaner" },
              ]}
            >
              <SelectTrigger className="text-xs px-2 h-11 min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All services">All services</SelectItem>
                <SelectItem value="Plumber">Plumber</SelectItem>
                <SelectItem value="Electrician">Electrician</SelectItem>
                <SelectItem value="Home cleaner">Home cleaner</SelectItem>
              </SelectContent>
            </Select>
            <Select
              defaultValue="Bengaluru"
              items={[{ value: "Bengaluru", label: "Bengaluru" }]}
            >
              <SelectTrigger className="text-xs px-2 h-11 min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Bengaluru">Bengaluru</SelectItem>
              </SelectContent>
            </Select>
            <Select
              defaultValue="4.5+"
              items={[
                { value: "4.5+", label: "4.5+" },
                { value: "4.0+", label: "4.0+" },
                { value: "All ratings", label: "All ratings" },
              ]}
            >
              <SelectTrigger className="text-xs px-2 h-11 min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="4.5+">4.5+</SelectItem>
                <SelectItem value="4.0+">4.0+</SelectItem>
                <SelectItem value="All ratings">All ratings</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <section className="mt-7">
            <div className="flex mb-3 justify-between items-center">
              <h2 className="font-semibold text-xl tracking-tight">
                Top rated near you
              </h2>
              <Button
                size="sm"
                variant="link"
                className="text-primary px-0 h-auto"
              >
                See all
              </Button>
            </div>
            <Empty media="icon" className="rounded-lg border hidden p-6">
              <EmptyHeader>
                <EmptyMedia>
                  <EmptyMediaIcon icon={SearchX} className="size-5" />
                </EmptyMedia>
                <EmptyTitle>No pros found</EmptyTitle>
                <EmptyDescription>
                  No pros match that search. Try another service or adjust your
                  filters.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
            <div className="grid gap-3 grid-cols-2">
              <Card
                className="shadow-xs rounded-xl border p-0 overflow-hidden"
                onClick={() => navigate("/worker-profile")}
              >
                <img
                  alt="Aarav Singh"
                  data-authorname="Josip Ivanković"
                  data-authorurl="https://unsplash.com/@piak"
                  data-blurhash="LKG8im~UEMMxIVIrxDt8-;RiS5ae"
                  data-photoid="aAMmjC4myFA"
                  src={
                    "https://images.unsplash.com/photo-1772233912621-f39626211d60?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwyfHxJbmRpYW4lMjBtYWxlJTIwcGx1bWJlciUyMHdvcmtpbmclMjBob21lJTIwcmVwYWlyfGVufDF8MXx8fDE3OTY1OTMzOTR8MA&ixlib=rb-4.1.0&q=80&w=1080"
                  }
                  className="w-full h-32 object-cover"
                />
                <CardContent className="flex p-3 flex-col gap-2">
                  <Badge
                    variant="secondary"
                    className="text-xs px-2 py-1 gap-1 w-fit"
                  >
                    <BadgeIcon icon={BadgeCheck} className="size-3.5" />{" "}
                    Verified
                  </Badge>
                  <div>
                    <h3 className="font-semibold text-sm">Aarav Singh</h3>
                    <p className="text-muted-foreground text-xs">
                      Trusted plumber
                    </p>
                  </div>
                  <div className="text-xs flex items-center gap-1">
                    <Star className="fill-chart-3 text-chart-3 size-3.5" />
                    <span className="font-medium">4.9</span>
                    <span className="text-muted-foreground">(184)</span>
                  </div>
                  <p className="font-semibold text-base">₹650/hr</p>
                  <div className="flex flex-col gap-1">
                    <p className="text-muted-foreground text-xs">
                      Bengaluru · 1.2 km
                    </p>
                    <p className="font-medium text-accent-foreground text-xs">
                      Available today
                    </p>
                  </div>
                </CardContent>
              </Card>
              <Card className="shadow-xs rounded-xl border p-0 overflow-hidden">
                <img
                  alt="Rohan Das"
                  data-authorname="Ewan Buck"
                  data-authorurl="https://unsplash.com/@e1buck"
                  data-blurhash="LRK9_CI^cZ?F~As:ENWCESt5t2Rm"
                  data-photoid="4HjF7TNV1us"
                  src={
                    "https://images.unsplash.com/photo-1788855865596-6507bff9fa8b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHw1fHxlbGVjdHJpY2lhbiUyMHJlcGFpcmluZyUyMHdpcmluZyUyMGF0JTIwaG9tZXxlbnwxfDF8fHwxNzk2NTkzMzk3fDA&ixlib=rb-4.1.0&q=80&w=1080"
                  }
                  className="w-full h-32 object-cover"
                />
                <CardContent className="flex p-3 flex-col gap-2">
                  <Badge
                    variant="secondary"
                    className="text-xs px-2 py-1 gap-1 w-fit"
                  >
                    <BadgeIcon icon={BadgeCheck} className="size-3.5" />{" "}
                    Verified
                  </Badge>
                  <div>
                    <h3 className="font-semibold text-sm">Rohan Das</h3>
                    <p className="text-muted-foreground text-xs">
                      Verified electrician
                    </p>
                  </div>
                  <div className="text-xs flex items-center gap-1">
                    <Star className="fill-chart-3 text-chart-3 size-3.5" />
                    <span className="font-medium">4.8</span>
                    <span className="text-muted-foreground">(126)</span>
                  </div>
                  <p className="font-semibold text-base">₹550/hr</p>
                  <div className="flex flex-col gap-1">
                    <p className="text-muted-foreground text-xs">
                      Bengaluru · 2.4 km
                    </p>
                    <p className="font-medium text-accent-foreground text-xs">
                      Available 9:00 AM
                    </p>
                  </div>
                </CardContent>
              </Card>
              <Card className="shadow-xs rounded-xl border p-0 overflow-hidden">
                <img
                  alt="Meera Nair"
                  data-authorname="Pranav Rasal"
                  data-authorurl="https://unsplash.com/@mrpranav87"
                  data-blurhash="L86aP3xu0fIVWXofoJWBE1Rj%1xa"
                  data-photoid="gT2EE7vj1hg"
                  src={
                    "https://images.unsplash.com/photo-1779595912252-53ffb2a484ea?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwyfHxJbmRpYW4lMjBmZW1hbGUlMjBob3VzZSUyMGNsZWFuZXIlMjBwcm9mZXNzaW9uYWwlMjBwb3J0cmFpdHxlbnwxfDF8fHwxNzk2NTkzMzk0fDA&ixlib=rb-4.1.0&q=80&w=1080"
                  }
                  className="w-full h-32 object-cover"
                />
                <CardContent className="flex p-3 flex-col gap-2">
                  <Badge
                    variant="secondary"
                    className="text-xs px-2 py-1 gap-1 w-fit"
                  >
                    <BadgeIcon icon={BadgeCheck} className="size-3.5" />{" "}
                    Verified
                  </Badge>
                  <div>
                    <h3 className="font-semibold text-sm">Meera Nair</h3>
                    <p className="text-muted-foreground text-xs">
                      Verified home cleaner
                    </p>
                  </div>
                  <div className="text-xs flex items-center gap-1">
                    <Star className="fill-chart-3 text-chart-3 size-3.5" />
                    <span className="font-medium">4.9</span>
                    <span className="text-muted-foreground">(98)</span>
                  </div>
                  <p className="font-semibold text-base">₹400/hr</p>
                  <div className="flex flex-col gap-1">
                    <p className="text-muted-foreground text-xs">
                      Bengaluru · 1.8 km
                    </p>
                    <p className="font-medium text-accent-foreground text-xs">
                      Available today
                    </p>
                  </div>
                </CardContent>
              </Card>
              <Card className="shadow-xs rounded-xl border hidden p-0 overflow-hidden">
                <img
                  alt="Neel Shah working as a carpenter"
                  data-authorname="Ankit Manoharan"
                  data-authorurl="https://unsplash.com/@ankit_manoharan"
                  data-blurhash="LGA,F2-pRiIn0LWAa#t7E1E2t7xa"
                  data-photoid="rJ5CjvFxEFQ"
                  src={
                    "https://images.unsplash.com/photo-1645597454479-14cb0e8bcabe?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwxfHxJbmRpYW4lMjBjYXJwZW50ZXIlMjBjcmFmdHNtYW4lMjB3b3JraW5nJTIwd29vZHxlbnwxfDF8fHwxNzk2NTkzNTQxfDA&ixlib=rb-4.1.0&q=80&w=1080"
                  }
                  className="w-full h-32 object-cover"
                />
                <CardContent className="flex p-3 flex-col gap-2">
                  <Badge
                    variant="secondary"
                    className="text-xs px-2 py-1 gap-1 w-fit"
                  >
                    <BadgeIcon icon={BadgeCheck} className="size-3.5" />{" "}
                    Verified
                  </Badge>
                  <div>
                    <h3 className="font-semibold text-sm">Neel Shah</h3>
                    <p className="text-muted-foreground text-xs">Carpenter</p>
                  </div>
                  <div className="text-xs flex items-center gap-1">
                    <Star className="fill-chart-3 text-chart-3 size-3.5" />
                    <span className="font-medium">4.8</span>
                    <span className="text-muted-foreground">(72)</span>
                  </div>
                  <p className="font-semibold text-base">₹700/hr</p>
                  <div className="flex flex-col gap-1">
                    <p className="text-muted-foreground text-xs">
                      Bengaluru · 3.1 km
                    </p>
                    <p className="font-medium text-accent-foreground text-xs">
                      Available tomorrow
                    </p>
                  </div>
                </CardContent>
              </Card>
              <Card className="shadow-xs rounded-xl border hidden p-0 overflow-hidden">
                <img
                  alt="Arjun Kumar holding a repair tool"
                  data-authorname="Juan Francisco Pineda Lopez"
                  data-authorurl="https://unsplash.com/@franckpl"
                  data-blurhash="LrLpp-krXTxDysw]axR*-oRkV@of"
                  data-photoid="GDwEaDB7FGc"
                  src={
                    "https://images.unsplash.com/photo-1692900407481-b29ae1e6ed5e?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwzfHxhcHBsaWFuY2UlMjByZXBhaXIlMjB0ZWNobmljaWFuJTIwd2l0aCUyMHRvb2xzfGVufDF8MXx8fDE3OTY1OTM1NTB8MA&ixlib=rb-4.1.0&q=80&w=1080"
                  }
                  className="w-full h-32 object-cover"
                />
                <CardContent className="flex p-3 flex-col gap-2">
                  <Badge
                    variant="secondary"
                    className="text-xs px-2 py-1 gap-1 w-fit"
                  >
                    <BadgeIcon icon={BadgeCheck} className="size-3.5" />{" "}
                    Verified
                  </Badge>
                  <div>
                    <h3 className="font-semibold text-sm">Arjun Kumar</h3>
                    <p className="text-muted-foreground text-xs">
                      Home repair technician
                    </p>
                  </div>
                  <div className="text-xs flex items-center gap-1">
                    <Star className="fill-chart-3 text-chart-3 size-3.5" />
                    <span className="font-medium">4.3</span>
                    <span className="text-muted-foreground">(63)</span>
                  </div>
                  <p className="font-semibold text-base">₹500/hr</p>
                  <div className="flex flex-col gap-1">
                    <p className="text-muted-foreground text-xs">
                      Bengaluru · 2.9 km
                    </p>
                    <p className="font-medium text-accent-foreground text-xs">
                      Available today
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
            <Button
              variant="outline"
              disabled={false}
              className="mt-4 w-full h-12"
            >
              Load more pros
            </Button>
          </section>
        </div>
        <nav className="bg-background border-t grid p-2 grid-cols-4">
          <Button variant="ghost" className="text-primary flex-col gap-1 h-14">
            <ButtonIcon icon={Search} className="size-5" />
            <span className="text-xs">Search</span>
          </Button>
          <Button
            variant="ghost"
            className="text-muted-foreground flex-col gap-1 h-14"
          >
            <ButtonIcon icon={CalendarDays} className="size-5" />
            <span className="text-xs">Bookings</span>
          </Button>
          <Button
            variant="ghost"
            className="text-muted-foreground flex-col gap-1 h-14"
          >
            <ButtonIcon icon={Heart} className="size-5" />
            <span className="text-xs">Saved</span>
          </Button>
          <Button
            variant="ghost"
            className="text-muted-foreground flex-col gap-1 h-14"
          >
            <ButtonIcon icon={UserRound} className="size-5" />
            <span className="text-xs">Profile</span>
          </Button>
        </nav>
      </div>
    </div>
  );
}
