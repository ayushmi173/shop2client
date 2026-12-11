'use client';

import React from 'react';

export function Spinner({
  className = '',
  size = 24,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
      style={{ width: size, height: size }}
      role="status"
      aria-label="Loading"
    />
  );
}

export function PageLoader({ text = 'Loading...' }: { text?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-muted-foreground">
      <Spinner size={32} />
      <span className="text-sm">{text}</span>
    </div>
  );
}
