'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Loader2,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Field,
  FieldLabel,
  Input,
} from '@/components/design/ui';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { api, API_BASE_URL } from '@/lib/api';

export interface EstimateRequestLike {
  id: string;
  requestNumber?: string;
  title?: string;
  status: string;
  estimatedPrice?: number;
  finalPrice?: number;
  labourCharges?: number;
  materialCharges?: number;
  visitingCharges?: number;
  additionalCharges?: number;
  warrantyMonths?: number;
  estimateApprovedByWorker?: boolean;
  estimateApprovedByCustomer?: boolean;
}

export function DigitalEstimateModal({
  open,
  request,
  role,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  request: EstimateRequestLike | null;
  role: 'worker' | 'customer';
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const [labour, setLabour] = useState('0');
  const [material, setMaterial] = useState('0');
  const [visiting, setVisiting] = useState('0');
  const [additional, setAdditional] = useState('0');
  const [warranty, setWarranty] = useState('0');
  const [busy, setBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [waBusy, setWaBusy] = useState(false);
  const [waNotice, setWaNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!request || !open) return;
    setLabour(String(request.labourCharges ?? 0));
    setMaterial(String(request.materialCharges ?? 0));
    setVisiting(String(request.visitingCharges ?? 0));
    setAdditional(String(request.additionalCharges ?? 0));
    setWarranty(String(request.warrantyMonths ?? 0));
    setError(null);
    setWaNotice(null);
  }, [request, open]);

  const parsed = useMemo(() => {
    const l = Math.max(0, Number(labour) || 0);
    const m = Math.max(0, Number(material) || 0);
    const v = Math.max(0, Number(visiting) || 0);
    const a = Math.max(0, Number(additional) || 0);
    const w = Math.max(0, Math.round(Number(warranty) || 0));
    return {
      labour: l,
      material: m,
      visiting: v,
      additional: a,
      warranty: w,
      total: l + m + v + a,
    };
  }, [labour, material, visiting, additional, warranty]);

  const canWorkerEdit =
    role === 'worker' &&
    request &&
    (request.status === 'ACCEPTED' || request.status === 'IN_PROGRESS');

  const saveWorkerEstimate = async () => {
    if (!request) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`/api/v1/service-requests/${request.id}/estimate`, {
        labourCharges: parsed.labour,
        materialCharges: parsed.material,
        visitingCharges: parsed.visiting,
        additionalCharges: parsed.additional,
        warrantyMonths: parsed.warranty,
      });
      onSuccess();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save digital estimate',
      );
    } finally {
      setBusy(false);
    }
  };

  const approveCustomerEstimate = async () => {
    if (!request) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(
        `/api/v1/service-requests/${request.id}/estimate/approve-customer`,
      );
      onSuccess();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not approve estimate',
      );
    } finally {
      setBusy(false);
    }
  };

  const downloadQuotationPdf = async () => {
    if (!request) return;
    setPdfBusy(true);
    setError(null);
    try {
      const token =
        typeof window !== 'undefined'
          ? localStorage.getItem('accessToken')
          : null;
      const response = await fetch(
        `${API_BASE_URL}/api/v1/service-requests/${request.id}/quotation/pdf?download=1`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: 'include',
        },
      );
      if (!response.ok) {
        throw new Error('Could not generate PDF quotation');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MistriPe-${request.requestNumber || request.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download PDF');
    } finally {
      setPdfBusy(false);
    }
  };

  const shareOnWhatsApp = async () => {
    if (!request) return;
    setWaBusy(true);
    setError(null);
    setWaNotice(null);
    try {
      const res = await api.post<{ whatsappUrl: string; pdfUrl: string }>(
        `/api/v1/service-requests/${request.id}/quotation/share-whatsapp`,
      );
      setWaNotice('MistriPe PDF quotation shared to WhatsApp.');
      if (res.data?.whatsappUrl && typeof window !== 'undefined') {
        window.open(res.data.whatsappUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not share via WhatsApp',
      );
    } finally {
      setWaBusy(false);
    }
  };

  const isCompleted = request?.status === 'COMPLETED';
  const hasAnyEstimate =
    request &&
    (request.labourCharges != null ||
      request.materialCharges != null ||
      request.visitingCharges != null ||
      request.additionalCharges != null ||
      request.warrantyMonths != null);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
    >
      <DialogContent
        className="max-w-lg"
        closeDisabled={busy}
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault();
        }}
        onInteractOutside={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <DialogHeader>
          <div className="flex items-center gap-2">
            <FileText className="size-4 text-primary" />
            <DialogTitle>
              {isCompleted
                ? 'Final Bill & Warranty'
                : 'Transparent Digital Estimate'}
            </DialogTitle>
          </div>
          {request && (
            <DialogDescription>
              {request.title} · #{request.requestNumber}
            </DialogDescription>
          )}
        </DialogHeader>

        {request && (
          <DialogBody className="space-y-4">
            {/* Digital approval status */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                {request.estimateApprovedByWorker ? (
                  <CheckCircle2 className="size-4 text-emerald-600" />
                ) : (
                  <Clock className="size-4 text-amber-500" />
                )}
                <span>
                  Worker:{' '}
                  <strong>
                    {request.estimateApprovedByWorker
                      ? 'Signed & approved'
                      : 'Pending'}
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                {request.estimateApprovedByCustomer ? (
                  <CheckCircle2 className="size-4 text-emerald-600" />
                ) : (
                  <Clock className="size-4 text-amber-500" />
                )}
                <span>
                  Customer:{' '}
                  <strong>
                    {request.estimateApprovedByCustomer
                      ? 'Approved'
                      : 'Awaiting approval'}
                  </strong>
                </span>
              </div>
            </div>

            {canWorkerEdit ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="est-labour">
                    Labour charges (₹)
                  </FieldLabel>
                  <Input
                    id="est-labour"
                    type="number"
                    min="0"
                    value={labour}
                    onChange={(e) => setLabour(e.target.value)}
                    className="h-10"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="est-material">
                    Material charges (₹)
                  </FieldLabel>
                  <Input
                    id="est-material"
                    type="number"
                    min="0"
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                    className="h-10"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="est-visiting">
                    Visiting charges (₹)
                  </FieldLabel>
                  <Input
                    id="est-visiting"
                    type="number"
                    min="0"
                    value={visiting}
                    onChange={(e) => setVisiting(e.target.value)}
                    className="h-10"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="est-additional">
                    Additional work (₹)
                  </FieldLabel>
                  <Input
                    id="est-additional"
                    type="number"
                    min="0"
                    value={additional}
                    onChange={(e) => setAdditional(e.target.value)}
                    className="h-10"
                  />
                </Field>
                <Field className="sm:col-span-2">
                  <FieldLabel htmlFor="est-warranty">
                    Service warranty (months)
                  </FieldLabel>
                  <Input
                    id="est-warranty"
                    type="number"
                    min="0"
                    max="120"
                    value={warranty}
                    onChange={(e) => setWarranty(e.target.value)}
                    className="h-10"
                  />
                </Field>
              </div>
            ) : !hasAnyEstimate ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/20 p-5 text-center text-sm text-muted-foreground">
                The professional has not submitted an itemized digital estimate
                yet.
              </div>
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border bg-card">
                <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span className="text-muted-foreground">Labour charges</span>
                  <span className="font-medium">₹{parsed.labour}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span className="text-muted-foreground">
                    Material charges
                  </span>
                  <span className="font-medium">₹{parsed.material}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span className="text-muted-foreground">
                    Visiting charges
                  </span>
                  <span className="font-medium">₹{parsed.visiting}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span className="text-muted-foreground">Additional work</span>
                  <span className="font-medium">₹{parsed.additional}</span>
                </div>
              </div>
            )}

            {/* Total & Warranty summary */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {isCompleted && request.finalPrice != null
                    ? 'Final bill'
                    : 'Estimated total'}
                </p>
                <p className="font-display text-2xl font-bold text-foreground">
                  ₹
                  {isCompleted && request.finalPrice != null
                    ? request.finalPrice
                    : parsed.total}
                </p>
              </div>
              <Badge
                variant="outline"
                className="gap-1.5 border-primary/30 bg-background px-3 py-1"
              >
                <ShieldCheck className="size-3.5 text-primary" />
                {parsed.warranty > 0
                  ? `${parsed.warranty}-month warranty`
                  : 'No warranty specified'}
              </Badge>
            </div>

            {canWorkerEdit && (
              <p className="text-xs text-muted-foreground">
                Submitting or updating this breakdown digitally signs it on your
                behalf and asks the customer to approve any changes before work
                proceeds.
              </p>
            )}

            {waNotice && (
              <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200">
                {waNotice}
              </Alert>
            )}
            {error && <Alert variant="destructive">{error}</Alert>}
          </DialogBody>
        )}

        <DialogFooter className="flex-wrap sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={downloadQuotationPdf}
              disabled={busy || pdfBusy}
            >
              {pdfBusy ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <Download className="mr-1.5 size-3.5" />
              )}
              MistriPe PDF
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={shareOnWhatsApp}
              disabled={busy || waBusy}
              className="border-emerald-500/40 text-emerald-700 hover:bg-emerald-50"
            >
              {waBusy ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <MessageCircle className="mr-1.5 size-3.5" />
              )}
              Share WhatsApp
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              Close
            </Button>
            {canWorkerEdit && (
              <Button onClick={saveWorkerEstimate} disabled={busy}>
                {busy ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="mr-1.5 size-4" />
                )}
                Save &amp; approve estimate
              </Button>
            )}
            {role === 'customer' &&
              request &&
              hasAnyEstimate &&
              !request.estimateApprovedByCustomer &&
              (request.status === 'ACCEPTED' ||
                request.status === 'IN_PROGRESS') && (
                <Button onClick={approveCustomerEstimate} disabled={busy}>
                  {busy ? (
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-1.5 size-4" />
                  )}
                  Approve estimate
                </Button>
              )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
