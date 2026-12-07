import { Globe } from "lucide-react";
import {
  Alert,
  AlertDescription,
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  ButtonIcon,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectList,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableElement,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@/components/flowcn";

import "./2507b565-0a28-4105-8876-169f685eb490.css";
import "./Verification-Queue.screen.css";

export default function VerificationQueue() {
  return (
    <div data-appearance="light">
      <div className="bg-background text-foreground w-full h-fit h-fit min-h-screen w-screen min-w-screen max-w-screen overflow-visible">
        <div className="flex px-4 pt-2 justify-end">
          <Button variant="ghost" size="sm" aria-label="Change language">
            <ButtonIcon icon={Globe} className="size-4" />
            English
          </Button>
        </div>
        <div className="flex min-h-screen">
          <aside className="bg-sidebar text-sidebar-foreground border-r flex px-4 py-6 flex-col shrink-0 w-56">
            <div className="font-semibold text-lg tracking-tight px-3">
              LocalConnect
            </div>
            <nav
              aria-label="Main navigation"
              className="flex mt-8 flex-col gap-1"
            >
              <a
                href="#"
                className="rounded-md text-sidebar-foreground text-sm px-3 py-2.5 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none"
              >
                Overview
              </a>
              <a
                href="#"
                aria-current="page"
                className="font-medium rounded-md bg-sidebar-accent text-sidebar-accent-foreground text-sm px-3 py-2.5 focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none"
              >
                Verification queue
              </a>
              <a
                href="#"
                className="rounded-md text-sidebar-foreground text-sm px-3 py-2.5 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none"
              >
                Workers
              </a>
              <a
                href="#"
                className="rounded-md text-sidebar-foreground text-sm px-3 py-2.5 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none"
              >
                Service requests
              </a>
              <a
                href="#"
                className="rounded-md text-sidebar-foreground text-sm px-3 py-2.5 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none"
              >
                Audit logs
              </a>
            </nav>
            <div className="border-t mt-auto pt-4">
              <div className="font-medium text-sm px-3">Ananya Rao · Admin</div>
            </div>
          </aside>
          <main className="p-6 grow shrink min-w-0 basis-[0%]">
            <div className="mx-auto max-w-7xl">
              <header className="flex flex-wrap justify-between items-start gap-4">
                <div>
                  <h1 className="font-semibold text-3xl tracking-tight">
                    Verification queue
                  </h1>
                  <p className="text-muted-foreground text-sm mt-2">
                    Review worker identity and skills documents before
                    activation.
                  </p>
                </div>
              </header>
              <section
                aria-label="Queue summary"
                className="grid mt-8 gap-4 grid-cols-3"
              >
                <Card className="shadow-2xs rounded-lg border-primary/40">
                  <CardContent className="p-5">
                    <p className="font-medium text-muted-foreground text-sm">
                      Pending review
                    </p>
                    <p className="font-semibold text-primary text-3xl mt-2">
                      14
                    </p>
                  </CardContent>
                </Card>
                <Card className="shadow-2xs rounded-lg">
                  <CardContent className="p-5">
                    <p className="font-medium text-muted-foreground text-sm">
                      Reviewed today
                    </p>
                    <p className="font-semibold text-2xl mt-2">6</p>
                  </CardContent>
                </Card>
                <Card className="shadow-2xs rounded-lg">
                  <CardContent className="p-5">
                    <p className="font-medium text-muted-foreground text-sm">
                      Needs follow-up
                    </p>
                    <p className="font-semibold text-2xl mt-2">2</p>
                  </CardContent>
                </Card>
              </section>
              <section
                aria-label="Worker verification records"
                className="mt-8"
              >
                <div className="flex flex-wrap justify-between items-end gap-4">
                  <div className="flex flex-wrap items-end gap-3">
                    <Field className="gap-1.5 w-64">
                      <FieldLabel className="sr-only">
                        Search worker or ID
                      </FieldLabel>
                      <Input
                        placeholder="Search worker or ID"
                        defaultValue=""
                        className="h-10 focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </Field>
                    <Field className="gap-1.5 w-52">
                      <FieldLabel className="sr-only">Document type</FieldLabel>
                      <Select
                        defaultValue="All document types"
                        items={[
                          {
                            value: "All document types",
                            label: "All document types",
                          },
                          { value: "Aadhaar", label: "Aadhaar" },
                          { value: "Selfie", label: "Selfie" },
                          { value: "PAN", label: "PAN" },
                          {
                            value: "Skill certificate",
                            label: "Skill certificate",
                          },
                        ]}
                      >
                        <SelectTrigger className="h-10 focus-visible:ring-2 focus-visible:ring-ring">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectList>
                            <SelectItem value="All document types">
                              All document types
                            </SelectItem>
                            <SelectItem value="Aadhaar">Aadhaar</SelectItem>
                            <SelectItem value="Selfie">Selfie</SelectItem>
                            <SelectItem value="PAN">PAN</SelectItem>
                            <SelectItem value="Skill certificate">
                              Skill certificate
                            </SelectItem>
                          </SelectList>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Tabs defaultValue="pending">
                      <TabsList className="h-10">
                        <TabsTrigger value="pending">Pending</TabsTrigger>
                        <TabsTrigger value="reviewed">Reviewed</TabsTrigger>
                        <TabsTrigger value="all">All</TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>
                  <p className="text-muted-foreground text-sm pb-2">
                    Updated just now
                  </p>
                </div>
                <div className="grid mt-5 gap-5 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_20rem]">
                  <Card className="shadow-2xs rounded-lg min-w-0 overflow-x-auto">
                    <CardContent className="flex px-0 flex-col gap-4">
                      <Table>
                        <TableElement>
                          <TableHeader>
                            <TableRow className="bg-muted/60">
                              <TableHead className="font-semibold whitespace-nowrap text-xs">
                                Worker
                              </TableHead>
                              <TableHead className="font-semibold whitespace-nowrap text-xs">
                                Submitted
                              </TableHead>
                              <TableHead className="font-semibold whitespace-nowrap text-xs">
                                Documents
                              </TableHead>
                              <TableHead className="font-semibold whitespace-nowrap text-xs">
                                City
                              </TableHead>
                              <TableHead className="font-semibold whitespace-nowrap text-xs">
                                Status
                              </TableHead>
                              <TableHead className="font-semibold text-right whitespace-nowrap text-xs">
                                Actions
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            <TableRow>
                              <TableCell>
                                <div className="flex items-center gap-3">
                                  <Avatar size="sm">
                                    <AvatarFallback>AS</AvatarFallback>
                                  </Avatar>
                                  <div className="flex flex-col gap-1">
                                    <span className="font-medium whitespace-nowrap text-sm">
                                      Aarav Singh
                                    </span>
                                    <span className="whitespace-nowrap text-muted-foreground text-xs">
                                      Plumber
                                    </span>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-muted-foreground text-sm">
                                12 Jun 2026
                              </TableCell>
                              <TableCell className="text-sm min-w-0">
                                Aadhaar front + back, Selfie
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-sm">
                                Bengaluru
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant="outline"
                                  className="rounded-md border-transparent"
                                >
                                  Pending
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div className="flex justify-end items-center gap-2">
                                  <Button size="sm" disabled={false}>
                                    Verify
                                  </Button>
                                  <Button
                                    variant="destructive"
                                    size="sm"
                                    disabled={false}
                                  >
                                    Reject
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell>
                                <div className="flex items-center gap-3">
                                  <Avatar size="sm">
                                    <AvatarFallback>MN</AvatarFallback>
                                  </Avatar>
                                  <div className="flex flex-col gap-1">
                                    <span className="font-medium whitespace-nowrap text-sm">
                                      Meera Nair
                                    </span>
                                    <span className="whitespace-nowrap text-muted-foreground text-xs">
                                      Home cleaner
                                    </span>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-muted-foreground text-sm">
                                11 Jun 2026
                              </TableCell>
                              <TableCell className="text-sm min-w-0">
                                Aadhaar, Selfie
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-sm">
                                Bengaluru
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant="outline"
                                  className="rounded-md border-transparent"
                                >
                                  Pending
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div className="flex justify-end items-center gap-2">
                                  <Button size="sm" disabled={false}>
                                    Verify
                                  </Button>
                                  <Button
                                    variant="destructive"
                                    size="sm"
                                    disabled={false}
                                  >
                                    Reject
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                            <TableRow>
                              <TableCell>
                                <div className="flex items-center gap-3">
                                  <Avatar size="sm">
                                    <AvatarFallback>RD</AvatarFallback>
                                  </Avatar>
                                  <div className="flex flex-col gap-1">
                                    <span className="font-medium whitespace-nowrap text-sm">
                                      Rohan Das
                                    </span>
                                    <span className="whitespace-nowrap text-muted-foreground text-xs">
                                      Electrician
                                    </span>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-muted-foreground text-sm">
                                11 Jun 2026
                              </TableCell>
                              <TableCell className="text-sm min-w-0">
                                PAN, Skill certificate
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-sm">
                                Mysuru
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant="outline"
                                  className="rounded-md border-transparent"
                                >
                                  Pending
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div className="flex justify-end items-center gap-2">
                                  <Button size="sm" disabled={false}>
                                    Verify
                                  </Button>
                                  <Button
                                    variant="destructive"
                                    size="sm"
                                    disabled={false}
                                  >
                                    Reject
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          </TableBody>
                        </TableElement>
                      </Table>
                    </CardContent>
                  </Card>
                  <Card className="shadow-2xs rounded-lg h-fit">
                    <CardHeader className="pb-4">
                      <CardTitle className="text-lg">Aarav Singh</CardTitle>
                      <CardDescription>
                        Plumber · Bengaluru · Submitted 12 Jun 2026
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-5">
                      <div className="rounded-md bg-muted/50 border p-3">
                        <p className="font-medium text-sm">Trust and safety</p>
                        <p className="text-muted-foreground text-sm mt-1">
                          We verify every worker to help keep the community
                          safe.
                        </p>
                      </div>
                      <div>
                        <p className="font-medium text-sm">Masked Aadhaar ID</p>
                        <p className="font-mono text-muted-foreground text-sm mt-1">
                          XXXX XXXX 4821
                        </p>
                      </div>
                      <div>
                        <p className="font-medium text-sm">
                          Selfie / document review
                        </p>
                        <Badge
                          variant="outline"
                          className="rounded-md bg-accent text-accent-foreground border-transparent mt-2"
                        >
                          Pending review
                        </Badge>
                      </div>
                      <Field className="gap-2">
                        <FieldLabel htmlFor="audit-note">Audit note</FieldLabel>
                        <Textarea
                          id="audit-note"
                          placeholder="Add a note for the verification audit trail"
                          defaultValue=""
                          className="resize-y min-h-24 focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </Field>
                      <Button
                        variant="secondary"
                        className="w-full focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Open full record
                      </Button>
                      <Alert className="hidden">
                        <AlertDescription>
                          Aarav Singh · Identity verified · Skill certificate
                          verified · Masked Aadhaar ending 4821.
                        </AlertDescription>
                        <Button variant="ghost" size="sm">
                          Close record
                        </Button>
                      </Alert>
                    </CardContent>
                  </Card>
                </div>
              </section>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
