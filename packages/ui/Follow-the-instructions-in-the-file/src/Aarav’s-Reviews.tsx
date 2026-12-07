import { useNavigate } from "react-router-dom";
import { ChevronLeft, Globe, Image, Star, ThumbsUp } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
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
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Aarav’s-Reviews.screen.css";

export default function AaravSReviews() {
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
            aria-label="Reviews navigation"
            className="bg-background border-b flex relative px-4 justify-between items-center h-12"
          >
            <button
              type="button"
              aria-label="Back to Aarav"
              className="text-primary flex items-center gap-1 h-11"
              onClick={() => navigate("/worker-profile")}
            >
              <ChevronLeft className="size-5" />
              <span className="text-sm">Aarav</span>
            </button>
            <h1 className="font-semibold -translate-x-1/2 text-foreground text-base absolute left-1/2">
              Reviews
            </h1>
            <div aria-hidden="true" className="w-16" />
          </header>
          <main className="p-4 flex-1 overflow-y-auto">
            <div className="flex flex-col gap-5">
              <div className="rounded-lg bg-card border flex p-3 items-center gap-3">
                <Avatar size="default" className="shrink-0 size-12">
                  <AvatarImage
                    src="/assets/generated/8b2833cf-65be-46be-a3d7-6c5aa96d2dcf.jpg"
                    alt="Aarav Singh"
                    className="size-full object-cover"
                  />
                  <AvatarFallback>AS</AvatarFallback>
                </Avatar>
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="font-semibold">Aarav Singh</span>
                  <span className="text-muted-foreground text-sm">
                    Verified Plumber
                  </span>
                </div>
              </div>
              <Card className="shadow-sm rounded-xl">
                <CardContent className="flex p-5 flex-col gap-5">
                  <div className="flex items-center gap-3">
                    <Star className="fill-primary text-primary size-7" />
                    <span className="font-semibold text-4xl tracking-tight">
                      4.9
                    </span>
                    <span className="text-muted-foreground text-sm">
                      Based on 184 reviews
                    </span>
                  </div>
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                      <span className="text-sm shrink-0 w-12">5 stars</span>
                      <div className="rounded-full bg-muted flex-1 h-2">
                        <div className="rounded-full bg-primary w-[88%] h-full" />
                      </div>
                      <span className="text-right text-muted-foreground text-sm shrink-0 w-16">
                        162 (88%)
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm shrink-0 w-12">4 stars</span>
                      <div className="rounded-full bg-muted flex-1 h-2">
                        <div className="rounded-full bg-primary w-[9%] h-full" />
                      </div>
                      <span className="text-right text-muted-foreground text-sm shrink-0 w-16">
                        17 (9%)
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm shrink-0 w-12">3 stars</span>
                      <div className="rounded-full bg-muted flex-1 h-2">
                        <div className="rounded-full bg-primary w-[2%] h-full" />
                      </div>
                      <span className="text-right text-muted-foreground text-sm shrink-0 w-16">
                        4 (2%)
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm shrink-0 w-12">2 stars</span>
                      <div className="rounded-full bg-muted flex-1 h-2">
                        <div className="rounded-full bg-primary w-[1%] h-full" />
                      </div>
                      <span className="text-right text-muted-foreground text-sm shrink-0 w-16">
                        1 (1%)
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm shrink-0 w-12">1 star</span>
                      <div className="rounded-full bg-muted flex-1 h-2">
                        <div className="rounded-full bg-primary w-0 h-full" />
                      </div>
                      <span className="text-right text-muted-foreground text-sm shrink-0 w-16">
                        0 (0%)
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Tabs defaultValue="all">
                <TabsList className="rounded-lg bg-muted grid p-1 grid-cols-2 w-full">
                  <TabsTrigger value="all">All reviews</TabsTrigger>
                  <TabsTrigger value="photos">With photos</TabsTrigger>
                </TabsList>
              </Tabs>
              <h2 className="font-semibold text-lg pt-1">Recent reviews</h2>
              <Empty media="icon" className="rounded-xl border hidden p-6">
                <EmptyHeader>
                  <EmptyMedia>
                    <EmptyMediaIcon icon={Image} className="size-5" />
                  </EmptyMedia>
                  <EmptyTitle>No photo reviews yet</EmptyTitle>
                  <EmptyDescription>
                    This sample profile has no customer photos in its reviews.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
              <Card className="shadow-sm rounded-xl">
                <CardContent className="flex p-4 flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <Avatar size="sm" className="shrink-0 size-10">
                      <AvatarFallback>AR</AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col flex-1 gap-1 min-w-0">
                      <span className="font-medium">Ananya Rao</span>
                      <span className="text-muted-foreground text-sm">
                        12 Jun 2026
                      </span>
                    </div>
                    <Badge
                      variant="secondary"
                      className="font-medium text-xs border border-border px-2 py-1"
                    >
                      Verified booking
                    </Badge>
                  </div>
                  <div aria-label="5 stars" className="flex items-center gap-1">
                    <Star className="fill-primary text-primary size-4" />
                    <Star className="fill-primary text-primary size-4" />
                    <Star className="fill-primary text-primary size-4" />
                    <Star className="fill-primary text-primary size-4" />
                    <Star className="fill-primary text-primary size-4" />
                  </div>
                  <p className="text-sm leading-6">
                    Aarav fixed our kitchen tap quickly and explained what was
                    wrong before starting. Clean work and fair pricing.
                  </p>
                  <div className="flex justify-end">
                    <Button size="default" variant="ghost">
                      <ButtonIcon icon={ThumbsUp} className="size-4" /> Helpful
                      12
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <Card className="shadow-sm rounded-xl">
                <CardContent className="flex p-4 flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <Avatar size="sm" className="shrink-0 size-10">
                      <AvatarFallback>VS</AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col flex-1 gap-1 min-w-0">
                      <span className="font-medium">Vikram Shah</span>
                      <span className="text-muted-foreground text-sm">
                        8 Jun 2026
                      </span>
                    </div>
                    <Badge
                      variant="secondary"
                      className="font-medium text-xs border border-border px-2 py-1"
                    >
                      Verified booking
                    </Badge>
                  </div>
                  <div aria-label="5 stars" className="flex items-center gap-1">
                    <Star className="fill-primary text-primary size-4" />
                    <Star className="fill-primary text-primary size-4" />
                    <Star className="fill-primary text-primary size-4" />
                    <Star className="fill-primary text-primary size-4" />
                    <Star className="fill-primary text-primary size-4" />
                  </div>
                  <p className="text-sm leading-6">
                    Arrived right on time, had all the parts, and tested
                    everything before leaving. Would book again.
                  </p>
                  <div className="flex justify-end">
                    <Button size="default" variant="ghost">
                      <ButtonIcon icon={ThumbsUp} className="size-4" /> Helpful
                      8
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <Card className="shadow-sm rounded-xl">
                <CardContent className="flex p-4 flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <Avatar size="sm" className="shrink-0 size-10">
                      <AvatarFallback>PM</AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col flex-1 gap-1 min-w-0">
                      <span className="font-medium">Priya Menon</span>
                      <span className="text-muted-foreground text-sm">
                        2 Jun 2026
                      </span>
                    </div>
                    <Badge
                      variant="secondary"
                      className="font-medium text-xs border border-border px-2 py-1"
                    >
                      Verified booking
                    </Badge>
                  </div>
                  <div aria-label="5 stars" className="flex items-center gap-1">
                    <Star className="fill-primary text-primary size-4" />
                    <Star className="fill-primary text-primary size-4" />
                    <Star className="fill-primary text-primary size-4" />
                    <Star className="fill-primary text-primary size-4" />
                    <Star className="fill-primary text-primary size-4" />
                  </div>
                  <p className="text-sm leading-6">
                    Professional and careful with our home. The final price
                    matched the estimate.
                  </p>
                  <div className="flex justify-end">
                    <Button size="default" variant="ghost">
                      <ButtonIcon icon={ThumbsUp} className="size-4" /> Helpful
                      6
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
