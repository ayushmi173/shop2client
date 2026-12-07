import { useNavigate } from "react-router-dom";
import { CheckCheck, ChevronLeft, Globe, Paperclip, Send } from "lucide-react";
import {
  Alert,
  AlertDescription,
  Avatar,
  AvatarImage,
  Badge,
  Button,
  ButtonIcon,
  Input,
  Separator,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Message-Aarav.screen.css";

export default function MessageAarav() {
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
              aria-label="Back to Aarav"
              className="text-primary flex items-center gap-1 h-11"
              onClick={() => navigate("/worker-profile")}
            >
              <ChevronLeft className="size-5" />
              <span className="text-sm">Aarav</span>
            </button>
            <h1 className="font-semibold -translate-x-1/2 text-foreground text-base absolute left-1/2">
              Message Aarav
            </h1>
            <div aria-hidden="true" className="w-16" />
          </header>
          <main className="px-4 pt-4 pb-6 flex-1 overflow-y-auto">
            <div className="rounded-xl bg-card border flex p-4 items-center gap-3">
              <Avatar size="default" className="shrink-0 size-12">
                <AvatarImage
                  src="/assets/generated/8b2833cf-65be-46be-a3d7-6c5aa96d2dcf.jpg"
                  alt="Aarav Singh"
                  className="size-full object-cover"
                />
              </Avatar>
              <div className="flex flex-col flex-1 gap-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">Aarav Singh</span>
                  <Badge variant="secondary" className="text-xs">
                    Verified
                  </Badge>
                </div>
                <span className="text-muted-foreground text-sm">
                  Plumber · Bengaluru
                </span>
                <span className="text-muted-foreground text-xs">
                  Usually replies in a few minutes
                </span>
              </div>
            </div>
            <div className="flex my-5 items-center gap-3">
              <Separator className="flex-1" />
              <span className="font-medium text-muted-foreground text-xs">
                Today
              </span>
              <Separator className="flex-1" />
            </div>
            <div className="flex flex-col gap-5">
              <div className="flex">
                <div className="flex flex-col gap-2 max-w-[85%]">
                  <div className="rounded-2xl px-4 py-3">
                    <p className="text-sm leading-5">
                      Hi Aarav, I have a leaking kitchen tap. Are you available
                      today?
                    </p>
                  </div>
                  <div className="text-muted-foreground text-xs flex px-1 items-center gap-1">
                    <span>10:32 AM</span>
                    <CheckCheck className="text-primary hidden size-3.5" />
                  </div>
                </div>
              </div>
              <div className="flex">
                <div className="flex flex-col gap-2 max-w-[85%]">
                  <div className="rounded-2xl px-4 py-3">
                    <p className="text-sm leading-5">
                      Hi! Yes, I can help with that. Is the leak coming from the
                      tap or the pipe beneath the sink?
                    </p>
                  </div>
                  <div className="text-muted-foreground text-xs flex px-1 items-center gap-1">
                    <span>10:34 AM</span>
                    <CheckCheck className="text-primary size-3.5" />
                  </div>
                </div>
              </div>
              <div className="flex">
                <div className="flex flex-col gap-2 max-w-[85%]">
                  <div className="rounded-2xl px-4 py-3">
                    <p className="text-sm leading-5">
                      It’s from the tap. Could you come around 2 PM?
                    </p>
                  </div>
                  <div className="text-muted-foreground text-xs flex px-1 items-center gap-1">
                    <span>10:36 AM</span>
                    <CheckCheck className="text-primary hidden size-3.5" />
                  </div>
                </div>
              </div>
              <div className="flex">
                <div className="flex flex-col gap-2 max-w-[85%]">
                  <div className="rounded-2xl px-4 py-3">
                    <p className="text-sm leading-5">
                      Absolutely. I can be there at 2:00 PM. The visit starts at
                      ₹500, and I’ll confirm the final cost before any work.
                    </p>
                  </div>
                  <div className="text-muted-foreground text-xs flex px-1 items-center gap-1">
                    <span>10:37 AM</span>
                    <CheckCheck className="text-primary size-3.5" />
                  </div>
                </div>
              </div>
              <div className="text-center text-muted-foreground text-sm hidden py-8">
                No messages yet. Send Aarav a message to get started.
              </div>
            </div>
            <div className="font-medium text-center rounded-xl bg-muted text-muted-foreground text-sm leading-5 border mx-auto my-5 px-4 py-3 max-w-xs">
              Keep communication and payments safe through LocalConnect.
            </div>
            <div className="flex gap-3">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => navigate("/worker-profile")}
              >
                View profile
              </Button>
              <Button
                className="flex-1"
                onClick={() => navigate("/book-service")}
              >
                Book a visit
              </Button>
            </div>
            <Alert className="hidden mt-3">
              <AlertDescription />
            </Alert>
          </main>
          <div className="bg-background border-t flex sticky bottom-0 p-3 items-center gap-2">
            <Button variant="ghost" size="icon" aria-label="Attach a file">
              <ButtonIcon icon={Paperclip} className="size-5" />
            </Button>
            <Input
              placeholder="Message Aarav…"
              defaultValue=""
              className="rounded-xl flex-1 min-w-0"
            />
            <Button size="icon" aria-label="Send message">
              <ButtonIcon icon={Send} className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
