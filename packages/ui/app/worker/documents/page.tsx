'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, AlertTriangle, CheckCircle, FileText, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import { CameraCapture } from '@/components/ui/camera-capture';
import { AadhaarUpload } from '@/components/ui/aadhaar-upload';

interface WorkerDocumentState {
  selfieImage: string | null;
  frontImage: string | null;
  backImage: string | null;
  aadhaarNumber: string;
}

export default function WorkerDocumentsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, hydrated } = useAuthStore();
  const [isLoading, setIsLoading] = useState(true);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [documents, setDocuments] = useState<WorkerDocumentState>({
    selfieImage: null,
    frontImage: null,
    backImage: null,
    aadhaarNumber: '',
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
      const response = await api.get<any>('/api/v1/workers/me/profile');
      if (response.success && response.data) {
        const worker = response.data;
        // Map existing documents to form state
        // The worker detail may include documents or we just show empty state
        // letting user re-upload
        setError('');
      }
    } catch (err: any) {
      setError(err.error?.message || 'Failed to load documents');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async () => {
    setSubmitLoading(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        selfieImage: documents.selfieImage,
        aadhaarFrontImage: documents.frontImage,
        aadhaarBackImage: documents.backImage,
        aadhaarNumber: documents.aadhaarNumber || undefined,
      };

      const response = await api.patch('/api/v1/workers/me/documents', payload);
      if (response.success) {
        setSuccess('Documents updated successfully. Re-verification required.');
        setIsLoading(false);
      }
    } catch (err: any) {
      setError(err.error?.message || 'Failed to update documents');
    } finally {
      setSubmitLoading(false);
    }
  };

  if (!hydrated || (authLoading && !documents.selfieImage)) {
    return (
      <div className="container py-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="container py-8">
        <Card>
          <CardContent className="text-center py-12">
            <AlertTriangle className="w-8 h-8 mx-auto text-destructive mb-4" />
            <h3 className="text-lg font-semibold mb-2">Authentication required</h3>
            <Button onClick={() => router.push('/auth')}>Sign In</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container py-8 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Update Identity Documents</h1>
        <Button variant="outline" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="mr-2 w-4 h-4" /> Back
        </Button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-4 mb-6">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 text-green-800 rounded-lg p-4 mb-6">
          <CheckCircle className="w-5 h-5 mr-2" />
          {success}
        </div>
      )}

      <section className="pro-card">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold">Identity Verification</h2>
            <p className="text-sm text-muted-foreground">
              Update your Aadhaar details and selfie. Documents will be re-verified after submission.
            </p>
          </div>

          {/* Live Selfie Capture */}
          <div className="border rounded-xl p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                <Camera className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <h4 className="font-medium">Live Photo Capture</h4>
                <p className="text-xs text-muted-foreground">
                  Take a real-time selfie for verification
                </p>
              </div>
            </div>

            <CameraCapture
              onCapture={(image) => setDocuments((prev) => ({ ...prev, selfieImage: image }))}
              capturedImage={documents.selfieImage}
            />
          </div>

          {/* Aadhaar Upload */}
          <div className="border rounded-xl p-4 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                <FileText className="w-4 h-4 text-purple-600" />
              </div>
              <div>
                <h4 className="font-medium">Aadhaar Card Upload</h4>
                <p className="text-xs text-muted-foreground">
                  Upload your Aadhaar for identity proof
                </p>
              </div>
            </div>

            <AadhaarUpload
              onUpload={(data) =>
                setDocuments((prev) => ({
                  ...prev,
                  frontImage: data.frontImage,
                  backImage: data.backImage,
                  aadhaarNumber: data.aadhaarNumber ?? prev.aadhaarNumber,
                }))
              }
              frontImage={documents.frontImage}
              backImage={documents.backImage}
              aadhaarNumber={documents.aadhaarNumber}
            />
          </div>

          <div className="pt-4">
            <Button
              type="button"
              onClick={handleSubmit}
              className="w-full h-12 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 hover:shadow-md transition-colors disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-3"
              disabled={submitLoading || !documents.selfieImage || !documents.frontImage}
            >
              {submitLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Update Documents
                </>
              )}
            </Button>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            All documents are encrypted and stored securely. Re-verification takes 24-48 hours.
          </p>
        </div>
      </section>
    </div>
  );
}
