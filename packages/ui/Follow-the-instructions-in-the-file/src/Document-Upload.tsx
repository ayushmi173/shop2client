import { Camera, ChevronLeft, Globe, Upload, UserRound } from "lucide-react";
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
import "./Document-Upload.screen.css";

export default function DocumentUpload() {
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
          aria-label="Identity verification navigation"
          className="bg-background border-t-border border-r-border border-b border-b-border border-l-border flex relative px-4 justify-between items-center h-12"
        >
          <button
            type="button"
            aria-label="Back to Your profile"
            className="text-primary flex items-center gap-1 h-11"
          >
            <ChevronLeft className="size-5" />
            <span className="text-sm">Your profile</span>
          </button>
          <h1 className="font-semibold -translate-x-1/2 text-foreground text-base absolute left-1/2">
            Verify identity
          </h1>
          <div aria-hidden="true" className="w-16" />
        </header>
        <main className="flex mx-auto px-4 pt-5 pb-8 flex-col gap-5 w-full max-w-md">
          <section
            aria-label="Verification progress"
            className="flex flex-col gap-3"
          >
            <div className="text-sm flex justify-between items-center">
              <span className="font-semibold">Step 2 of 3</span>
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
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-2xl tracking-tight">
              Let’s verify it’s you
            </h2>
            <p className="text-muted-foreground text-sm">
              We verify every worker to help keep bookings safe.
            </p>
          </section>
          <Alert className="rounded-lg bg-accent/50 text-accent-foreground border border-accent">
            <AlertDescription className="text-sm">
              Your documents are encrypted and only used for verification.
            </AlertDescription>
          </Alert>
          <Card className="rounded-xl p-5 gap-5">
            <CardHeader className="p-0">
              <CardTitle className="text-lg">Selfie</CardTitle>
              <CardDescription>Required</CardDescription>
            </CardHeader>
            <div
              aria-label="Selfie capture preview"
              className="rounded-lg bg-muted text-muted-foreground border border-border flex flex-col justify-center items-center gap-2 h-36"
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
          <Card className="rounded-xl p-5 gap-5">
            <CardHeader className="p-0">
              <CardTitle className="text-lg">Aadhaar ID</CardTitle>
              <CardDescription>
                Your Aadhaar number is masked after review.
              </CardDescription>
            </CardHeader>
            <div className="grid gap-3 grid-cols-2">
              <div className="rounded-lg bg-muted/50 border border-dashed border-border flex p-3 flex-col gap-3">
                <span className="font-medium text-sm">Front side</span>
                <div className="text-muted-foreground flex flex-col justify-center items-center gap-2 min-h-20">
                  <Upload aria-hidden="true" className="size-5" />
                  <span className="text-primary text-xs hidden">Uploaded</span>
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
              <div className="rounded-lg bg-muted/50 border border-dashed border-border flex p-3 flex-col gap-3">
                <span className="font-medium text-sm">Back side</span>
                <div className="text-muted-foreground flex flex-col justify-center items-center gap-2 min-h-20">
                  <Upload aria-hidden="true" className="size-5" />
                  <span className="text-primary text-xs hidden">Uploaded</span>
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
            <div className="rounded-lg bg-muted border border-border hidden p-3 flex-col gap-1">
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
          <Card className="rounded-xl p-4">
            <CardContent className="flex px-0 flex-row justify-between items-center gap-3">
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
          <div className="rounded-xl bg-card border flex p-4 flex-col gap-4">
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
        </main>
      </div>
    </div>
  );
}
