'use client';

import { useState } from 'react';
import { Camera } from 'lucide-react';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function PhotoGallery({
  photos,
  label = 'Site photos',
}: {
  photos?: string[] | null;
  label?: string;
}) {
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);

  if (!photos || photos.length === 0) return null;

  return (
    <>
      <div className="space-y-1.5">
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Camera className="size-3.5" />
          {label} ({photos.length})
        </p>
        <div className="flex flex-wrap gap-2">
          {photos.map((src, idx) => (
            <button
              key={`${idx}-${src.slice(0, 32)}`}
              type="button"
              onClick={() => setPreviewSrc(src)}
              className="group relative size-16 overflow-hidden rounded-lg border border-border bg-muted transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`View ${label.toLowerCase()} ${idx + 1}`}
            >
              <img
                src={src}
                alt={`${label} ${idx + 1}`}
                className="size-full object-cover"
              />
            </button>
          ))}
        </div>
      </div>

      <Dialog
        open={Boolean(previewSrc)}
        onOpenChange={(open) => {
          if (!open) setPreviewSrc(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
          </DialogHeader>
          <DialogBody className="flex items-center justify-center bg-muted/20 p-3">
            {previewSrc && (
              <img
                src={previewSrc}
                alt={label}
                className="max-h-[70dvh] w-auto rounded-lg object-contain"
              />
            )}
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}
