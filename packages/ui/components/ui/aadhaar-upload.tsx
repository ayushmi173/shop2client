'use client';

import { useEffect, useState, useRef } from 'react';
import {
  Upload,
  X,
  CheckCircle,
  FileText,
  AlertCircle,
  Eye,
  EyeOff,
  Shield,
} from 'lucide-react';
import { Button } from './button';
import { Input } from './input';
import { cn } from '@/lib/utils';


  // Compress image using Canvas API
  const compressImage = (
    image: string,
    maxWidth: number = 800,
    maxHeight: number = 1200,
  ): Promise<string> => {
    return new Promise<string>(resolve => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        
        // Calculate new dimensions maintaining aspect ratio
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }
        if (height > maxHeight) {
          width = (width * maxHeight) / height;
          height = maxHeight;
        }
        
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, width, height);
        
        // Convert to blob and then to data URL with compression quality
        canvas.toBlob((blob) => {
          if (blob) {
            const reader = new FileReader();
            reader.readAsDataURL(blob);
            reader.onloadend = () => {
              resolve(reader.result as string);
            };
          } else {
            resolve(image);
          }
        }, 'image/jpeg', 0.8); // Quality parameter (0-1)
      };
      img.src = image;
    });
  };

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

interface AadhaarUploadProps {
  onUpload: (data: { frontImage: string; backImage?: string; aadhaarNumber?: string }) => void;
  frontImage?: string | null;
  backImage?: string | null;
  aadhaarNumber?: string;
  className?: string;
}

export function AadhaarUpload({
  onUpload,
  frontImage: initialFront,
  backImage: initialBack,
  aadhaarNumber: initialNumber,
  className,
}: AadhaarUploadProps) {
  const [frontImage, setFrontImage] = useState<string | null>(initialFront || null);

  const [backImage, setBackImage] = useState<string | null>(initialBack || null);
  const [aadhaarNumber, setAadhaarNumber] = useState(initialNumber || '');
  const [showNumber, setShowNumber] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeUpload, setActiveUpload] = useState<'front' | 'back' | null>(null);
  const [saved, setSaved] = useState(Boolean(initialFront));

  // Existing documents load asynchronously after this component mounts, so
  // adopt them once they arrive. Without this the upload boxes stay empty even
  // though the worker already has saved Aadhaar images.
  useEffect(() => {
    if (initialFront && initialFront !== frontImage) {
      setFrontImage(initialFront);
      setSaved(true);
    }
  }, [initialFront]);

  useEffect(() => {
    if (initialBack && initialBack !== backImage) {
      setBackImage(initialBack);
    }
  }, [initialBack]);

  useEffect(() => {
    if (initialNumber && initialNumber !== aadhaarNumber) {
      setAadhaarNumber(initialNumber);
    }
  }, [initialNumber]);

  const persistToParent = (
    front: string | null,
    back: string | null,
    number: string,
  ) => {
    onUpload({
      frontImage: front || '',
      backImage: back || undefined,
      aadhaarNumber: number.replace(/\s/g, '') || undefined,
    });
  };

  // Editing a previously saved draft invalidates what the parent form holds,
  // so the user must press Save again before submitting.
  const markDirty = () => {
    if (!saved) return;
    setSaved(false);
    onUpload({ frontImage: '', backImage: undefined, aadhaarNumber: undefined });
  };

  const handleSave = () => {
    if (!frontImage) {
      setError('Upload the front side of your Aadhaar card before saving.');
      return;
    }
    setError(null);
    persistToParent(frontImage, backImage, aadhaarNumber);
    setSaved(true);
  };

  const frontInputRef = useRef<HTMLInputElement>(null);
  const backInputRef = useRef<HTMLInputElement>(null);

  const formatAadhaar = (value: string): string => {
    // Remove all non-digits
    const digits = value.replace(/\D/g, '');
    // Format as XXXX XXXX XXXX
    const parts = [];
    for (let i = 0; i < digits.length && i < 12; i += 4) {
      parts.push(digits.slice(i, i + 4));
    }
    return parts.join(' ');
  };

  const handleAadhaarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatAadhaar(e.target.value);
    setAadhaarNumber(formatted);
    setError(null);
    markDirty();
  };

  const handleFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    side: 'front' | 'back'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG, PNG, etc.)');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size should be less than 5MB');
      return;
    }

    setActiveUpload(side);
    setError(null);

    try {
      // Compress before storing so the base64 data URL submitted with the
      // registration payload stays small.
      const imageData = await compressImage(await readFileAsDataUrl(file), 800, 1200);

      const nextFront = side === 'front' ? imageData : frontImage;
      const nextBack = side === 'back' ? imageData : backImage;

      setFrontImage(nextFront);
      setBackImage(nextBack);
      markDirty();
    } catch (err) {
      setError('Failed to process image. Please try again.');
    } finally {
      setActiveUpload(null);
    }
  };

  const removeImage = (side: 'front' | 'back') => {
    const nextFront = side === 'front' ? null : frontImage;
    const nextBack = side === 'back' ? null : backImage;

    setFrontImage(nextFront);
    setBackImage(nextBack);
    if (side === 'front' && frontInputRef.current) frontInputRef.current.value = '';
    if (side === 'back' && backInputRef.current) backInputRef.current.value = '';

    // Removing an image must invalidate the document state so the parent form
    // cannot continue without a valid Aadhaar front image.
    setSaved(false);
    onUpload({ frontImage: nextFront || '', backImage: nextBack || undefined, aadhaarNumber: aadhaarNumber.replace(/\s/g, '') || undefined });
  };

  return (
    <div className={cn('space-y-6', className)}>
      {/* Info Banner */}
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex gap-3">
        <Shield className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-blue-900">Why we need your Aadhaar?</p>
          <p className="text-xs text-blue-700 mt-1">
            Aadhaar verification helps us verify your identity and build trust with customers.
            Your information is encrypted and securely stored.
          </p>
        </div>
      </div>

      {/* Front Side Upload */}
      <div>
        <label className="text-sm font-medium mb-2 block">
          Aadhaar Card - Front Side <span className="text-red-500">*</span>
        </label>
        
        {!frontImage ? (
          <div
            onClick={() => frontInputRef.current?.click()}
            className={cn(
              'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors',
              'hover:border-primary hover:bg-primary/5',
              activeUpload === 'front' && 'border-primary bg-primary/5'
            )}
          >
            <input
              ref={frontInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleFileSelect(e, 'front')}
              className="hidden"
            />
            <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto mb-3">
              <Upload className="w-6 h-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground">
              Click to upload front side
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              JPG, PNG up to 5MB
            </p>
          </div>
        ) : (
          <div className="relative rounded-xl overflow-hidden border">
            <img
              src={frontImage}
              alt="Aadhaar front"
              className="w-full h-48 object-cover"
            />
            <div className="absolute top-2 right-2 flex gap-2">
              <Button
                size="icon-sm"
                variant="ghost"
                className="p-1 bg-card/90 rounded-lg hover:bg-card transition-colors"
                onClick={() => removeImage('front')}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="absolute bottom-2 left-2 bg-green-500 text-white px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1">
              <CheckCircle className="w-3 h-3" />
              Front uploaded
            </div>
          </div>
        )}
      </div>

      {/* Back Side Upload (Optional) */}
      <div>
        <label className="text-sm font-medium mb-2 block">
          Aadhaar Card - Back Side <span className="text-muted-foreground">(Optional)</span>
        </label>
        
        {!backImage ? (
          <div
            onClick={() => backInputRef.current?.click()}
            className={cn(
              'border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors',
              'hover:border-primary hover:bg-primary/5',
              activeUpload === 'back' && 'border-primary bg-primary/5'
            )}
          >
            <input
              ref={backInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleFileSelect(e, 'back')}
              className="hidden"
            />
            <div className="flex items-center justify-center gap-3">
              <div className="w-10 h-10 bg-muted rounded-full flex items-center justify-center">
                <FileText className="w-5 h-5 text-muted-foreground" />
              </div>
              <div className="text-left">
                <p className="text-sm font-medium text-foreground">
                  Upload back side
                </p>
                <p className="text-xs text-muted-foreground">
                  For complete verification
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative rounded-xl overflow-hidden border">
            <img
              src={backImage}
              alt="Aadhaar back"
              className="w-full h-32 object-cover"
            />
            <div className="absolute top-2 right-2">
              <Button
                size="icon-sm"
                variant="ghost"
                className="p-1 bg-card/90 rounded-lg hover:bg-card transition-colors"
                onClick={() => removeImage('back')}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="absolute bottom-2 left-2 bg-green-500 text-white px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1">
              <CheckCircle className="w-3 h-3" />
              Back uploaded
            </div>
          </div>
        )}
      </div>

      {/* Aadhaar Number Input (Optional) */}
      <div>
        <label className="text-sm font-medium mb-2 block">
          Aadhaar Number <span className="text-muted-foreground">(Optional)</span>
        </label>
        <div className="relative">
          <Input
            type={showNumber ? 'text' : 'password'}
            value={aadhaarNumber}
            onChange={handleAadhaarChange}
            placeholder="XXXX XXXX XXXX"
            maxLength={14} // 12 digits + 2 spaces
            className="pr-10 font-mono tracking-wider"
          />
          <button
            type="button"
            onClick={() => setShowNumber(!showNumber)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {showNumber ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Enter for faster verification (optional)
        </p>
      </div>

      {/* Explicit save: uploading a file must not submit the form on its own. */}
      <div className="flex flex-col gap-2">
        <Button
          type="button"
          onClick={handleSave}
          disabled={!frontImage}
          className="w-full"
        >
          <CheckCircle className="w-4 h-4 mr-2" />
          Save Aadhaar Details
        </Button>
        <p className={cn('text-xs', saved ? 'text-green-600' : 'text-muted-foreground')}>
          {saved ? 'Aadhaar details saved' : 'Not saved yet'}
        </p>
      </div>

      {/* Error message */}
      {error && (
        <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          {error}
        </div>
      )}

    </div>
  );
}
