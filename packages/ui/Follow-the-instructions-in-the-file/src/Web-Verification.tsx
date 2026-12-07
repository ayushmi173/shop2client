import { useNavigate } from "react-router-dom";
import { Camera, Globe, Sparkles, Upload, UserRound } from "lucide-react";
import {
  Alert,
  AlertDescription,
  Button,
  ButtonIcon,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Field,
  FieldLabel,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Web-Verification.screen.css";

export default function WebVerification() {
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
        <main className="grid mx-auto p-8 gap-8 grid-cols-[minmax(0,1.8fr)_minmax(16rem,0.8fr)] w-full max-w-6xl">
          <div className="flex flex-col gap-6 min-w-0">
            <section
              aria-label="Verification progress"
              className="flex flex-col gap-3"
            >
              <div className="text-sm flex justify-between items-center gap-4">
                <span className="font-semibold text-primary">Step 2 of 3</span>
                <span className="text-muted-foreground">
                  Identity verification
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Step 2 of 3"
                aria-valuemin="0"
                aria-valuemax="3"
                aria-valuenow="2"
                className="rounded-full bg-muted w-full h-2 overflow-hidden"
              >
                <div className="rounded-full bg-primary w-2/3 h-full" />
              </div>
            </section>
            <section className="flex flex-col gap-1">
              <h1 className="font-semibold text-2xl tracking-tight">
                Let’s verify it’s you
              </h1>
              <p className="text-muted-foreground text-sm">
                We verify every worker to help keep bookings safe.
              </p>
            </section>
            <Alert className="bg-accent text-accent-foreground border-accent">
              <AlertDescription className="text-sm">
                Your documents are encrypted and only used for verification.
              </AlertDescription>
            </Alert>
            <Card className="shadow-xs rounded-xl border-border p-6 gap-5">
              <CardHeader className="p-0">
                <CardTitle className="text-lg">Selfie</CardTitle>
                <CardDescription>Required</CardDescription>
              </CardHeader>
              <div
                aria-label="Selfie capture preview"
                className="rounded-lg bg-muted text-muted-foreground border border-border flex flex-col justify-center items-center gap-3 h-48"
              >
                <Camera aria-hidden="true" className="size-8" />
                <UserRound aria-hidden="true" className="size-8" />
              </div>
              <p className="text-muted-foreground text-sm">
                Take a clear selfie in good light
              </p>
              <Button className="w-full h-11">
                <ButtonIcon icon={Camera} className="size-4" />
                Open camera
              </Button>
            </Card>
            <Card className="shadow-xs rounded-xl border-border p-6 gap-5">
              <CardHeader className="p-0">
                <CardTitle className="text-lg">Aadhaar ID</CardTitle>
                <CardDescription>
                  Your Aadhaar number is masked after review.
                </CardDescription>
              </CardHeader>
              <div className="grid gap-4 grid-cols-2">
                <div className="rounded-lg bg-muted/50 border border-dashed border-border flex p-4 flex-col gap-3">
                  <span className="font-medium text-sm">Front side</span>
                  <div className="text-muted-foreground flex flex-col justify-center items-center gap-2 min-h-20">
                    <Upload aria-hidden="true" className="size-5" />
                    <span className="text-primary text-xs hidden">
                      Uploaded
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Take photo of Aadhaar front side"
                    className="w-full min-h-11"
                  >
                    <ButtonIcon icon={Camera} className="size-4" />
                    Take photo
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Choose file for Aadhaar front side"
                    className="w-full min-h-11"
                  >
                    Choose file
                  </Button>
                </div>
                <div className="rounded-lg bg-muted/50 border border-dashed border-border flex p-4 flex-col gap-3">
                  <span className="font-medium text-sm">Back side</span>
                  <div className="text-muted-foreground flex flex-col justify-center items-center gap-2 min-h-20">
                    <Upload aria-hidden="true" className="size-5" />
                    <span className="text-primary text-xs hidden">
                      Uploaded
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Take photo of Aadhaar back side"
                    className="w-full min-h-11"
                  >
                    <ButtonIcon icon={Camera} className="size-4" />
                    Take photo
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Choose file for Aadhaar back side"
                    className="w-full min-h-11"
                  >
                    Choose file
                  </Button>
                </div>
              </div>
              <div className="rounded-lg bg-muted border border-border hidden p-4 flex-col gap-1">
                <span className="font-medium text-sm">
                  Aadhaar number detected
                </span>
                <span className="font-mono text-base tracking-wider">
                  •••• •••• 4821
                </span>
                <span className="text-muted-foreground text-xs">
                  Auto-filled from front image
                </span>
              </div>
            </Card>
            <Card className="shadow-xs rounded-xl border-border p-4">
              <CardContent className="flex px-0 justify-between items-center gap-3">
                <div className="flex items-center gap-3">
                  <Upload
                    aria-hidden="true"
                    className="text-muted-foreground size-5"
                  />
                  <div className="flex flex-col gap-1">
                    <span className="font-medium text-sm">PAN card</span>
                    <span className="text-muted-foreground text-xs">
                      Optional
                    </span>
                  </div>
                </div>
                <Button variant="outline" size="sm" className="min-h-11">
                  Add PAN card
                </Button>
              </CardContent>
            </Card>
            <Field orientation="horizontal" className="items-start gap-3">
              <Checkbox
                aria-label="Confirm documents and information are accurate"
                defaultChecked={false}
              />
              <FieldLabel className="text-sm leading-5">
                I confirm these documents are mine and the information is
                accurate.
              </FieldLabel>
            </Field>
            <div className="flex flex-col gap-2">
              <Button disabled className="w-full h-12">
                Submit for verification
              </Button>
              <Alert className="hidden">
                <AlertDescription>
                  Submitted. Your documents are ready for review.
                </AlertDescription>
              </Alert>
              <p className="text-center text-muted-foreground text-sm">
                Upload your selfie and both Aadhaar sides to continue.
              </p>
            </div>
          </div>
          <aside className="min-w-0">
            <Card className="shadow-xs rounded-xl border-border p-6 gap-6">
              <CardHeader className="p-0">
                <CardTitle className="text-lg">Your privacy matters</CardTitle>
                <CardDescription>
                  Documents are encrypted and used only for verification.
                </CardDescription>
              </CardHeader>
              <div className="text-sm flex flex-col gap-4">
                <p>1. Upload documents</p>
                <p>2. We review them</p>
                <p>3. Your profile goes live</p>
              </div>
              <a
                href="#support"
                className="font-medium text-primary text-sm"
                onClick={() => navigate("/web-support")}
              >
                Support
              </a>
            </Card>
          </aside>
        </main>
      </div>
    </div>
  );
}
