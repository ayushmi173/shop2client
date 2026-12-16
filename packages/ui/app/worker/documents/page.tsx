'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  FileText,
  Loader2,
  Shield,
  Upload,
  X,
} from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Progress,
} from '@/components/design/ui';
import { CameraCapture } from '@/components/ui/camera-capture';
import { AadhaarUpload } from '@/components/ui/aadhaar-upload';
import { api } from '@/lib/api';
import { withAccessToken } from '@/lib/media-url';
import { compressImageFile } from '@/lib/image-compress';
import { useAuthStore } from '@/stores/auth';
import { cn } from '@/lib/utils';

interface WorkerDocumentState {
  selfieImage: string | null;
  frontImage: string | null;
  backImage: string | null;
  aadhaarNumber: string;
  panImage: string | null;
  panNumber: string;
}

interface WorkerDocument {
  documentType:
    | 'SELFIE'
    | 'AADHAAR_FRONT'
    | 'AADHAAR_BACK'
    | 'PAN_CARD'
    | string;
  documentUrl: string;
  aadhaarNumber?: string | null;
  panNumber?: string | null;
}

export default function WorkerDocumentsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, hydrated } = useAuthStore();
  const [isLoading, setIsLoading] = useState(true);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const [documents, setDocuments] = useState<WorkerDocumentState>({
    selfieImage: null,
    frontImage: null,
    backImage: null,
    aadhaarNumber: '',
    panImage: null,
    panNumber: '',
  });

  useEffect(() => {
    if (!hydrated) return;

    if (!authLoading && !isAuthenticated) {
      router.push('/auth?return=/worker/documents');
      return;
    }

    fetchDocuments();
  }, [isAuthenticated, authLoading, hydrated, router]);

  const fetchDocuments = async () => {
    try {
      const response = await api.get<WorkerDocument[]>(
        '/api/v1/workers/me/documents',
      );
      if (response.success && Array.isArray(response.data)) {
        const next: WorkerDocumentState = {
          selfieImage: null,
          frontImage: null,
          backImage: null,
          aadhaarNumber: '',
          panImage: null,
          panNumber: '',
        };
        for (const document of response.data) {
          if (document.documentType === 'SELFIE')
            next.selfieImage = document.documentUrl;
          if (document.documentType === 'AADHAAR_FRONT') {
            next.frontImage = document.documentUrl;
            next.aadhaarNumber = document.aadhaarNumber ?? '';
          }
          if (document.documentType === 'AADHAAR_BACK')
            next.backImage = document.documentUrl;
          if (document.documentType === 'PAN_CARD') {
            next.panImage = document.documentUrl;
            next.panNumber = document.panNumber ?? '';
          }
        }
        setDocuments(next);
      }
      setError('');
    } catch (err: any) {
      setError(err?.error?.message || 'Failed to load documents');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async () => {
    setSubmitLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await api.patch('/api/v1/workers/me/documents', {
        selfieImage: documents.selfieImage || undefined,
        aadhaarFrontImage: documents.frontImage || undefined,
        aadhaarBackImage: documents.backImage || undefined,
        aadhaarNumber: documents.aadhaarNumber || undefined,
        panImage: documents.panImage || undefined,
        panNumber: documents.panNumber.trim().toUpperCase() || undefined,
      });
      if (response.success) {
        setSuccess(
          'Documents submitted. Re-verification usually takes 24–48 hours.',
        );
      }
    } catch (err: any) {
      setError(err?.error?.message || 'Failed to update documents');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handlePanFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Upload a PAN card image (JPG or PNG).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('PAN card image must be smaller than 10MB.');
      return;
    }
    try {
      // Compress before storing so the base64 payload sent to the API is small.
      const imageData = await compressImageFile(file, 'document');
      setDocuments((prev) => ({ ...prev, panImage: imageData }));
      setError('');
    } catch {
      setError('Could not read that image. Please try again.');
    }
  };

  if (!hydrated || (authLoading && !documents.selfieImage)) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 py-16 text-center">
        <AlertCircle className="mx-auto mb-3 h-7 w-7 text-destructive" />
        <h1 className="text-xl font-semibold">Sign in required</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in to upload and manage your verification documents.
        </p>
        <Link href="/auth?return=/worker/documents">
          <Button className="mt-5">Sign in</Button>
        </Link>
      </div>
    );
  }

  const canSubmit = Boolean(
    documents.selfieImage && documents.frontImage && confirmed,
  );

  return (
    <main className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 p-4 pb-8 sm:gap-8 sm:p-8 lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,0.8fr)]">
      <div className="flex min-w-0 flex-col gap-6">
        <section
          aria-label="Verification progress"
          className="flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="font-semibold text-primary">Step 2 of 3</span>
            <span className="text-muted-foreground">Identity verification</span>
          </div>
          <Progress value={66} />
        </section>

        <div className="flex items-start justify-between gap-4">
          <section className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold tracking-tight">
              Let&apos;s verify it&apos;s you
            </h1>
            <p className="text-sm text-muted-foreground">
              We verify every worker to help keep bookings safe.
            </p>
          </section>
          <Button
            variant="outline"
            size="sm"
            className="h-10 shrink-0 px-3"
            onClick={() => router.back()}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
          </Button>
        </div>

        {error && <Alert variant="destructive">{error}</Alert>}
        {success && (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
              <CheckCircle className="h-5 w-5" />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">
                Submitted for verification
              </span>
              <span className="text-xs text-emerald-700">{success}</span>
            </div>
          </div>
        )}

        <Alert className="border-accent bg-accent text-accent-foreground">
          <span className="text-sm">
            Your documents are encrypted and only used for verification.
          </span>
        </Alert>

        <Card className="rounded-xl border-border p-6">
          <CardHeader className="p-0">
            <CardTitle className="text-lg">Selfie</CardTitle>
            <CardDescription>Required</CardDescription>
          </CardHeader>
          <CameraCapture
            onCapture={(image) =>
              setDocuments((prev) => ({ ...prev, selfieImage: image }))
            }
            capturedImage={withAccessToken(documents.selfieImage)}
          />
        </Card>

        <Card className="rounded-xl border-border p-6">
          <CardHeader className="p-0">
            <CardTitle className="text-lg">Aadhaar ID</CardTitle>
            <CardDescription>
              Your Aadhaar number is masked after review. Changes are saved when
              you submit for verification.
            </CardDescription>
          </CardHeader>
          <AadhaarUpload
            onUpload={(data) =>
              setDocuments((prev) => ({
                ...prev,
                frontImage: data.frontImage || null,
                backImage: data.backImage ?? prev.backImage,
                aadhaarNumber: data.aadhaarNumber ?? prev.aadhaarNumber,
              }))
            }
            frontImage={withAccessToken(documents.frontImage)}
            backImage={withAccessToken(documents.backImage)}
            aadhaarNumber={documents.aadhaarNumber}
          />
        </Card>

        <Card className="rounded-xl border-border p-4">
          <CardContent className="flex flex-col gap-4 px-0">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-muted-foreground" />
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-medium">PAN card</span>
                  <span className="text-xs text-muted-foreground">
                    Optional · helps with payouts and tax details
                  </span>
                </div>
              </div>
              {documents.panImage && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setDocuments((prev) => ({
                      ...prev,
                      panImage: null,
                      panNumber: '',
                    }))
                  }
                >
                  <X className="mr-1 h-4 w-4" /> Remove
                </Button>
              )}
            </div>

            {documents.panImage ? (
              <div className="flex items-center gap-3 rounded-lg border border-border p-3">
                <img
                  src={documents.panImage}
                  alt="PAN card preview"
                  className="h-16 w-24 rounded object-cover"
                />
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium">PAN card uploaded</span>
                  <span className="text-xs text-muted-foreground">
                    It will be reviewed with your identity documents.
                  </span>
                </div>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border p-6 text-center hover:border-primary hover:bg-primary/5">
                <Upload className="h-6 w-6 text-muted-foreground" />
                <span className="text-sm font-medium">
                  Upload PAN card image
                </span>
                <span className="text-xs text-muted-foreground">
                  JPG or PNG up to 5MB
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePanFile}
                />
              </label>
            )}

            <Input
              value={documents.panNumber}
              onChange={(event) =>
                setDocuments((prev) => ({
                  ...prev,
                  panNumber: event.target.value.toUpperCase().slice(0, 10),
                }))
              }
              placeholder="ABCDE1234F"
              maxLength={10}
              className="font-mono uppercase tracking-wider"
              aria-label="PAN number"
            />
          </CardContent>
        </Card>

        <label className="flex items-start gap-3 text-sm leading-5">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
            className="mt-0.5 size-5 shrink-0 rounded border-border accent-primary"
          />
          <span>
            I confirm these documents are mine and the information is accurate.
          </span>
        </label>

        <div className="flex flex-col items-start gap-2">
          <Button
            className={cn(
              'h-10 w-full px-6 sm:w-auto sm:min-w-[220px]',
              success && 'bg-emerald-600 hover:bg-emerald-700 text-white',
            )}
            onClick={handleSubmit}
            disabled={!canSubmit || submitLoading}
          >
            {submitLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : success ? (
              <span className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4" />
                Submitted for verification
              </span>
            ) : (
              'Submit for verification'
            )}
          </Button>
          <p className="text-xs text-muted-foreground">
            Upload your selfie and Aadhaar front side to submit for
            verification.
          </p>
        </div>
      </div>

      <aside className="min-w-0">
        <Card className="sticky top-6 rounded-xl border-border p-6">
          <CardHeader className="p-0">
            <CardTitle className="text-lg">Your privacy matters</CardTitle>
            <CardDescription>
              Documents are encrypted and used only for verification.
            </CardDescription>
          </CardHeader>
          <div className="mt-4 flex flex-col gap-4 text-sm">
            <p>1. Upload documents</p>
            <p>2. We review them</p>
            <p>3. Your profile goes live</p>
          </div>
          <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="h-4 w-4" />
            Secure and private
          </div>
          <Link
            href="/support"
            className="mt-4 inline-block text-sm font-medium text-primary"
          >
            Support
          </Link>
        </Card>
      </aside>
    </main>
  );
}
