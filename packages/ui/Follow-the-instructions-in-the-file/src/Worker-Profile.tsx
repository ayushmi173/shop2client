import { useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Globe,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Star,
} from "lucide-react";
import {
  Alert,
  AlertDescription,
  Avatar,
  AvatarImage,
  Badge,
  Button,
  ButtonEndIcon,
  ButtonIcon,
  Calendar,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Worker-Profile.screen.css";

export default function WorkerProfile() {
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
        <div className="flex mx-auto flex-col w-full min-h-screen max-w-md">
          <header
            aria-label="Worker profile navigation"
            className="bg-background border-t-border border-r-border border-b border-b-border border-l-border flex relative px-4 justify-between items-center h-12"
          >
            <button
              type="button"
              aria-label="Back to Search"
              className="text-primary flex items-center gap-1 h-11"
              onClick={() => navigate("/worker-search")}
            >
              <ChevronLeft className="size-5" />
              <span className="text-sm">Search</span>
            </button>
            <h1 className="font-semibold -translate-x-1/2 text-foreground text-base absolute left-1/2">
              Worker profile
            </h1>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Edit profile"
              className="size-11"
            >
              <ButtonIcon icon={Pencil} className="size-4" />
            </Button>
          </header>
          <main className="px-4 pt-5 pb-6 grow shrink basis-[0%] overflow-y-auto">
            <div className="flex flex-col gap-5">
              <Card className="shadow-sm rounded-2xl border-border">
                <CardContent className="flex p-5 flex-col gap-5">
                  <div className="flex items-center gap-4">
                    <Avatar
                      size="lg"
                      className="ring-4 ring-accent rounded-full shrink-0 size-24"
                    >
                      <AvatarImage
                        src="/assets/generated/8b2833cf-65be-46be-a3d7-6c5aa96d2dcf.jpg"
                        alt="Aarav Singh"
                        className="size-full object-cover"
                      />
                    </Avatar>
                    <div className="flex flex-col flex-1 gap-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-semibold text-xl tracking-tight">
                          Aarav Singh
                        </h2>
                        <Badge variant="secondary" className="font-medium">
                          VERIFIED
                        </Badge>
                      </div>
                      <p className="text-muted-foreground text-sm">
                        Plumber · 7 years experience
                      </p>
                      <div className="text-muted-foreground text-sm flex items-center gap-1.5">
                        <MapPin className="text-primary size-4" />
                        <span>Bengaluru</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-center border-t grid pt-4 gap-2 grid-cols-3">
                    <div className="flex flex-col items-center gap-1">
                      <span className="font-semibold text-lg flex items-center gap-1">
                        <Star className="fill-primary text-primary size-4" />
                        4.9
                      </span>
                      <span className="text-muted-foreground text-xs">
                        184 reviews
                      </span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <span className="font-semibold text-lg">184</span>
                      <span className="text-muted-foreground text-xs">
                        Jobs completed
                      </span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <span className="font-semibold text-lg">₹650</span>
                      <span className="text-muted-foreground text-xs">
                        per hour
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    aria-label="View all 184 reviews"
                    className="text-primary px-0 justify-between w-full"
                    onClick={() => navigate("/aarav’s-reviews")}
                  >
                    Read all 184 reviews
                    <ButtonEndIcon icon={ChevronRight} className="size-4" />
                  </Button>
                  <p className="rounded-lg bg-muted text-muted-foreground text-xs px-3 py-2 self-start">
                    Minimum charge ₹500
                  </p>
                </CardContent>
              </Card>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">Top rated</Badge>
                <Badge variant="secondary">Identity verified</Badge>
                <Badge variant="secondary">On time</Badge>
              </div>
              <Card className="shadow-sm rounded-2xl border-border">
                <CardHeader>
                  <CardTitle>About Aarav</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground text-sm leading-6">
                    Reliable plumbing repairs, installations and emergency
                    fixes. I bring the right tools, explain the work clearly,
                    and leave your space tidy.
                  </p>
                </CardContent>
              </Card>
              <Card className="shadow-sm rounded-2xl border-border">
                <CardHeader>
                  <CardTitle>Availability</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <Calendar
                    mode="single"
                    selected={new Date(2026, 5, 18)}
                    defaultMonth={new Date(2026, 5, 1)}
                    className="mx-auto w-full max-w-xs"
                  />
                  <Tabs defaultValue="9:00 AM">
                    <TabsList className="rounded-lg bg-muted grid p-1 grid-cols-3 w-full">
                      <TabsTrigger value="9:00 AM">9:00 AM</TabsTrigger>
                      <TabsTrigger value="11:30 AM">11:30 AM</TabsTrigger>
                      <TabsTrigger value="2:00 PM">2:00 PM</TabsTrigger>
                    </TabsList>
                  </Tabs>
                </CardContent>
              </Card>
              <Card className="shadow-sm rounded-2xl border-border">
                <CardHeader>
                  <CardTitle>Documents verified</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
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
          </main>
          <div className="backdrop-blur-sm bg-background/95 border-t flex sticky bottom-0 px-4 py-3 items-center gap-3">
            <Button
              size="lg"
              className="flex-1 h-11"
              onClick={() => navigate("/book-service")}
            >
              Book Aarav
            </Button>
            <Button
              size="icon"
              variant="secondary"
              aria-label="Call Aarav"
              className="shrink-0 size-11"
            >
              <ButtonIcon icon={Phone} className="size-5" />
            </Button>
            <Button
              size="lg"
              variant="secondary"
              aria-label="Message Aarav"
              className="shrink-0 h-11"
              onClick={() => navigate("/message-aarav")}
            >
              <ButtonIcon icon={MessageCircle} className="size-5" />
              Message
            </Button>
          </div>
          <Alert className="hidden mx-4 mb-3">
            <AlertDescription />
          </Alert>
        </div>
      </div>
    </div>
  );
}
