import { useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  Bell,
  CalendarDays,
  ChevronDown,
  Globe,
  Heart,
  LayoutGrid,
  MapPin,
  Mic,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  UserRound,
  Wrench,
  Zap,
} from "lucide-react";
import {
  Badge,
  BadgeIcon,
  Button,
  ButtonIcon,
  Card,
  CardContent,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupAddonIcon,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TabsTriggerIcon,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Discover-Remix.screen.css";

export default function DiscoverRemix() {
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
        <div className="flex flex-col min-h-screen">
          <main className="px-5 pb-6 flex-1 overflow-y-auto">
            <header className="flex pt-4 pb-6 justify-between items-center">
              <div className="flex items-center gap-2">
                <div className="rounded-xl bg-primary text-primary-foreground flex justify-center items-center size-9">
                  <Sparkles className="size-5" />
                </div>
                <span className="font-semibold text-lg tracking-tight">
                  LocalConnect
                </span>
              </div>
              <Button
                variant="outline"
                size="icon"
                aria-label="Notifications"
                className="rounded-full size-10"
              >
                <ButtonIcon icon={Bell} className="size-4" />
              </Button>
            </header>
            <section className="pb-6">
              <div className="text-muted-foreground text-sm flex mb-3 items-center gap-2">
                <MapPin className="text-primary size-4" />
                <span>Indiranagar, Bengaluru</span>
                <ChevronDown className="size-4" />
              </div>
              <h1 className="font-semibold text-3xl leading-tight tracking-tight max-w-xs">
                Good help is closer than you think.
              </h1>
              <p className="text-muted-foreground text-sm mt-2">
                Book a trusted local pro in just a few taps.
              </p>
            </section>
            <InputGroup className="shadow-xs rounded-xl bg-card border-border h-12">
              <InputGroupAddon>
                <InputGroupAddonIcon
                  icon={Search}
                  className="text-muted-foreground size-5"
                />
              </InputGroupAddon>
              <Input
                placeholder="What do you need help with?"
                defaultValue=""
                className="shadow-none border-0 focus-visible:ring-0"
              />
              <InputGroupAddon align="inline-end">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Voice search"
                >
                  <ButtonIcon icon={Mic} className="size-4" />
                </Button>
              </InputGroupAddon>
            </InputGroup>
            <div className="flex mt-7 justify-between items-center">
              <h2 className="font-semibold text-base tracking-tight">
                Browse services
              </h2>
              <span className="text-muted-foreground text-xs">
                Popular nearby
              </span>
            </div>
            <Tabs className="mt-3" defaultValue="all">
              <TabsList className="rounded-2xl bg-muted grid p-1 grid-cols-4 w-full h-auto">
                <TabsTrigger
                  value="all"
                  className="rounded-xl text-xs flex flex-col gap-1 h-16"
                >
                  <TabsTriggerIcon icon={LayoutGrid} className="size-5" />
                  All
                </TabsTrigger>
                <TabsTrigger
                  value="plumbing"
                  className="rounded-xl text-xs flex flex-col gap-1 h-16"
                >
                  <TabsTriggerIcon icon={Wrench} className="size-5" />
                  Plumbing
                </TabsTrigger>
                <TabsTrigger
                  value="electrical"
                  className="rounded-xl text-xs flex flex-col gap-1 h-16"
                >
                  <TabsTriggerIcon icon={Zap} className="size-5" />
                  Electrical
                </TabsTrigger>
                <TabsTrigger
                  value="cleaning"
                  className="rounded-xl text-xs flex flex-col gap-1 h-16"
                >
                  <TabsTriggerIcon icon={Sparkles} className="size-5" />
                  Cleaning
                </TabsTrigger>
              </TabsList>
              <TabsContent value="all" className="mt-6">
                <div className="flex mb-4 justify-between items-end">
                  <div>
                    <h2 className="font-semibold text-xl tracking-tight">
                      Trusted around you
                    </h2>
                    <p className="text-muted-foreground text-sm mt-1">
                      Top-rated pros, ready when you are
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-primary"
                    onClick={() => navigate("/worker-search")}
                  >
                    View all
                  </Button>
                </div>
                <Card className="shadow-xs rounded-2xl mb-4 p-0 overflow-hidden">
                  <div className="relative h-40">
                    <img
                      src={
                        "https://images.unsplash.com/photo-1772233912621-f39626211d60?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwyfHxJbmRpYW4lMjBtYWxlJTIwcGx1bWJlciUyMHdvcmtpbmclMjBob21lJTIwcmVwYWlyfGVufDF8MXx8fDE3OTY1OTMzOTR8MA&ixlib=rb-4.1.0&q=80&w=1080"
                      }
                      alt="Aarav Singh at work"
                      data-photoid="aAMmjC4myFA"
                      data-authorname="Josip Ivanković"
                      data-authorurl="https://unsplash.com/@piak"
                      data-blurhash="LKG8im~UEMMxIVIrxDt8-;RiS5ae"
                      className="size-full object-cover"
                    />
                    <div className="bg-linear-to-t from-black/70 via-black/30 to-transparent absolute inset-0" />
                    <div className="text-primary-foreground flex absolute inset-x-0 bottom-0 p-4 justify-between items-end">
                      <div>
                        <Badge
                          variant="secondary"
                          className="bg-card/90 text-card-foreground mb-2 gap-1"
                        >
                          <BadgeIcon icon={BadgeCheck} className="size-3.5" />
                          Top match
                        </Badge>
                        <h3 className="font-semibold text-lg">Aarav Singh</h3>
                        <p className="text-primary-foreground/80 text-sm">
                          Plumbing · 1.2 km away
                        </p>
                      </div>
                      <div className="rounded-full bg-black/40 text-sm flex mb-1 px-2 py-1 items-center gap-1">
                        <Star className="fill-primary-foreground text-primary-foreground size-3.5" />
                        4.9
                      </div>
                    </div>
                  </div>
                  <CardContent className="flex p-4 justify-between items-center gap-3">
                    <div>
                      <p className="font-semibold">
                        ₹650{" "}
                        <span className="font-normal text-muted-foreground">
                          / hour
                        </span>
                      </p>
                      <p className="text-muted-foreground text-xs mt-1">
                        Verified · 184 completed jobs
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Save Aarav"
                      >
                        <ButtonIcon icon={Heart} className="size-5" />
                      </Button>
                      <Button
                        size="sm"
                        className="rounded-full px-4"
                        onClick={() => navigate("/worker-profile")}
                      >
                        View profile
                      </Button>
                    </div>
                  </CardContent>
                </Card>
                <Card className="shadow-xs rounded-2xl hidden mb-4 p-3">
                  <CardContent className="flex px-0 flex-col gap-1">
                    <p className="font-semibold">More local pros</p>
                    <p className="text-muted-foreground text-sm">
                      Neel Shah · Carpenter · 4.8 · ₹700/hr · Bengaluru
                    </p>
                    <p className="text-muted-foreground text-sm">
                      Arjun Kumar · Home repair · 4.7 · ₹500/hr · Bengaluru
                    </p>
                  </CardContent>
                </Card>
                <div className="flex mb-3 pt-2 justify-between items-center">
                  <h3 className="font-semibold">More trusted pros</h3>
                  <Badge variant="outline" className="rounded-full gap-1">
                    <BadgeIcon icon={SlidersHorizontal} className="size-3" />
                    4.5+ rated
                  </Badge>
                </div>
                <Card className="shadow-xs rounded-2xl mb-3 p-3">
                  <CardContent className="flex px-0 flex-col gap-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          "https://images.unsplash.com/photo-1788855865596-6507bff9fa8b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHw1fHxlbGVjdHJpY2lhbiUyMHJlcGFpcmluZyUyMHdpcmluZyUyMGF0JTIwaG9tZXxlbnwxfDF8fHwxNzk2NTkzMzk3fDA&ixlib=rb-4.1.0&q=80&w=1080"
                        }
                        alt="Rohan Das, electrician"
                        data-photoid="4HjF7TNV1us"
                        data-authorname="Ewan Buck"
                        data-authorurl="https://unsplash.com/@e1buck"
                        data-blurhash="LRK9_CI^cZ?F~As:ENWCESt5t2Rm"
                        className="rounded-xl size-20 object-cover"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-semibold text-ellipsis whitespace-nowrap overflow-hidden">
                            Rohan Das
                          </h3>
                          <BadgeCheck className="text-primary shrink-0 size-4" />
                        </div>
                        <p className="text-muted-foreground text-sm">
                          Electrician · 2.4 km
                        </p>
                        <div className="text-sm flex mt-1 items-center gap-1">
                          <Star className="fill-chart-3 text-chart-3 size-3.5" />
                          <span className="font-medium">4.8</span>
                          <span className="text-muted-foreground">(126)</span>
                          <span className="font-semibold text-foreground ml-1">
                            ₹550/hr
                          </span>
                        </div>
                        <p className="text-muted-foreground text-xs mt-1">
                          Available today, 9:00 AM
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Save Rohan"
                      >
                        <ButtonIcon icon={Heart} className="size-5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
                <Card className="shadow-xs rounded-2xl p-3">
                  <CardContent className="flex px-0 flex-col gap-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          "https://images.unsplash.com/photo-1779595912252-53ffb2a484ea?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwyfHxJbmRpYW4lMjBmZW1hbGUlMjBob3VzZSUyMGNsZWFuZXIlMjBwcm9mZXNzaW9uYWwlMjBwb3J0cmFpdHxlbnwxfDF8fHwxNzk2NTkzMzk0fDA&ixlib=rb-4.1.0&q=80&w=1080"
                        }
                        alt="Meera Nair, home cleaner"
                        data-photoid="gT2EE7vj1hg"
                        data-authorname="Pranav Rasal"
                        data-authorurl="https://unsplash.com/@mrpranav87"
                        data-blurhash="L86aP3xu0fIVWXofoJWBE1Rj%1xa"
                        className="rounded-xl size-20 object-cover"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-semibold text-ellipsis whitespace-nowrap overflow-hidden">
                            Meera Nair
                          </h3>
                          <BadgeCheck className="text-primary shrink-0 size-4" />
                        </div>
                        <p className="text-muted-foreground text-sm">
                          Home cleaner · 1.8 km
                        </p>
                        <div className="text-sm flex mt-1 items-center gap-1">
                          <Star className="fill-chart-3 text-chart-3 size-3.5" />
                          <span className="font-medium">4.9</span>
                          <span className="text-muted-foreground">(98)</span>
                          <span className="font-semibold text-foreground ml-1">
                            ₹400/hr
                          </span>
                        </div>
                        <p className="text-muted-foreground text-xs mt-1">
                          Available today
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Save Meera"
                      >
                        <ButtonIcon icon={Heart} className="size-5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="plumbing" className="mt-6">
                <Card className="shadow-xs rounded-2xl p-0 overflow-hidden">
                  <div className="relative h-40">
                    <img
                      src={
                        "https://images.unsplash.com/photo-1772233912621-f39626211d60?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwyfHxJbmRpYW4lMjBtYWxlJTIwcGx1bWJlciUyMHdvcmtpbmclMjBob21lJTIwcmVwYWlyfGVufDF8MXx8fDE3OTY1OTMzOTR8MA&ixlib=rb-4.1.0&q=80&w=1080"
                      }
                      alt="Aarav Singh, plumber"
                      data-photoid="aAMmjC4myFA"
                      data-authorname="Josip Ivanković"
                      data-authorurl="https://unsplash.com/@piak"
                      data-blurhash="LKG8im~UEMMxIVIrxDt8-;RiS5ae"
                      className="size-full object-cover"
                    />
                    <div className="bg-linear-to-t from-black/70 via-black/25 to-transparent absolute inset-0" />
                    <div className="text-primary-foreground absolute inset-x-0 bottom-0 p-4">
                      <h3 className="font-semibold text-xl">Aarav Singh</h3>
                      <p className="text-primary-foreground/80 text-sm">
                        Verified plumber · Available today
                      </p>
                    </div>
                  </div>
                  <CardContent className="flex p-4 justify-between items-center">
                    <div>
                      <p className="font-semibold">₹650/hr</p>
                      <p className="text-muted-foreground text-sm">
                        4.9 · 184 reviews · 1.2 km
                      </p>
                    </div>
                    <Button
                      size="sm"
                      className="rounded-full"
                      onClick={() => navigate("/worker-profile")}
                    >
                      View profile
                    </Button>
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="electrical" className="mt-6">
                <Card className="shadow-xs rounded-2xl p-3">
                  <CardContent className="flex px-0 flex-col gap-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          "https://images.unsplash.com/photo-1788855865596-6507bff9fa8b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHw1fHxlbGVjdHJpY2lhbiUyMHJlcGFpcmluZyUyMHdpcmluZyUyMGF0JTIwaG9tZXxlbnwxfDF8fHwxNzk2NTkzMzk3fDA&ixlib=rb-4.1.0&q=80&w=1080"
                        }
                        alt="Rohan Das, electrician"
                        data-photoid="4HjF7TNV1us"
                        data-authorname="Ewan Buck"
                        data-authorurl="https://unsplash.com/@e1buck"
                        data-blurhash="LRK9_CI^cZ?F~As:ENWCESt5t2Rm"
                        className="rounded-xl size-20 object-cover"
                      />
                      <div className="flex-1">
                        <h3 className="font-semibold">Rohan Das</h3>
                        <p className="text-muted-foreground text-sm">
                          Verified electrician · 2.4 km
                        </p>
                        <p className="font-semibold text-sm mt-2">
                          ₹550/hr · 4.8 ★
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Save Rohan"
                      >
                        <ButtonIcon icon={Heart} className="size-5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="cleaning" className="mt-6">
                <Card className="shadow-xs rounded-2xl p-3">
                  <CardContent className="flex px-0 flex-col gap-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          "https://images.unsplash.com/photo-1779595912252-53ffb2a484ea?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3ODc2NDd8MHwxfHNlYXJjaHwyfHxJbmRpYW4lMjBmZW1hbGUlMjBob3VzZSUyMGNsZWFuZXIlMjBwcm9mZXNzaW9uYWwlMjBwb3J0cmFpdHxlbnwxfDF8fHwxNzk2NTkzMzk0fDA&ixlib=rb-4.1.0&q=80&w=1080"
                        }
                        alt="Meera Nair, home cleaner"
                        data-photoid="gT2EE7vj1hg"
                        data-authorname="Pranav Rasal"
                        data-authorurl="https://unsplash.com/@mrpranav87"
                        data-blurhash="L86aP3xu0fIVWXofoJWBE1Rj%1xa"
                        className="rounded-xl size-20 object-cover"
                      />
                      <div className="flex-1">
                        <h3 className="font-semibold">Meera Nair</h3>
                        <p className="text-muted-foreground text-sm">
                          Verified home cleaner · 1.8 km
                        </p>
                        <p className="font-semibold text-sm mt-2">
                          ₹400/hr · 4.9 ★
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Save Meera"
                      >
                        <ButtonIcon icon={Heart} className="size-5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </main>
          <nav
            aria-label="Main navigation"
            className="backdrop-blur-sm bg-background/95 border-x-border border-t border-t-border border-b-border grid px-2 pt-2 pb-3 grid-cols-4"
          >
            <Button
              variant="ghost"
              className="text-primary flex flex-col gap-1 h-14"
              onClick={() => navigate("/worker-search")}
            >
              <ButtonIcon icon={Search} className="size-5" />
              <span className="text-xs">Discover</span>
            </Button>
            <Button
              variant="ghost"
              className="text-muted-foreground flex flex-col gap-1 h-14"
            >
              <ButtonIcon icon={CalendarDays} className="size-5" />
              <span className="text-xs">Bookings</span>
            </Button>
            <Button
              variant="ghost"
              className="text-muted-foreground flex flex-col gap-1 h-14"
            >
              <ButtonIcon icon={Heart} className="size-5" />
              <span className="text-xs">Saved</span>
            </Button>
            <Button
              variant="ghost"
              className="text-muted-foreground flex flex-col gap-1 h-14"
            >
              <ButtonIcon icon={UserRound} className="size-5" />
              <span className="text-xs">Profile</span>
            </Button>
          </nav>
        </div>
      </div>
    </div>
  );
}
