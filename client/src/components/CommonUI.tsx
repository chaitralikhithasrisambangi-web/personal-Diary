import React from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-col gap-4 border-b border-[#D8C8B8]/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <p className="mb-1 text-xs font-medium uppercase tracking-[0.2em] text-[#8d6d5c]">
            {eyebrow}
          </p>
        )}
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#5a4033] sm:text-4xl">
          {title}
        </h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-[#7a6457]">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

export function SaveStatusBadge({
  status,
  savedAt,
  error,
}: {
  status: 'idle' | 'saving' | 'saved' | 'error' | 'dirty';
  savedAt?: string | null;
  error?: string | null;
}) {
  if (status === 'saving') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D8C8B8] bg-[#FFFDF9] px-3 py-1 text-xs font-medium text-[#765747]">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Saving to database...
      </span>
    );
  }
  if (status === 'saved') {
    const timeText = savedAt
      ? new Date(savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#9ab099] bg-[#f4f8f3] px-3 py-1 text-xs font-medium text-[#3c623b]">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Saved{timeText ? ` at ${timeText}` : ''}
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-[#c9918b] bg-[#fdf3f2] px-3 py-1 text-xs font-medium text-[#8a423a]"
        title={error || undefined}
      >
        <AlertCircle className="h-3.5 w-3.5" />
        Save failed
      </span>
    );
  }
  if (status === 'dirty') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C7AE98] bg-[#F2E9DC] px-3 py-1 text-xs font-medium text-[#765747]">
        Unsaved changes
      </span>
    );
  }
  return null;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  danger = true,
  onConfirm,
  onCancel,
  loading = false,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#38271e]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="vintage-card w-full max-w-md p-6 notebook-fade-in">
        <div className="flex items-start justify-between gap-4">
          <h3 className="font-serif text-2xl font-semibold text-[#5a4033]">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1 text-[#7a6457] hover:bg-[#F2E9DC]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#7a6457]">{message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onCancel} className="journal-btn-secondary" disabled={loading}>
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={danger ? 'journal-btn-danger' : 'journal-btn-primary'}
            disabled={loading}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="vintage-card-soft flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#D8C8B8] bg-[#F2E9DC] text-[#765747]">
        {icon}
      </div>
      <h3 className="font-serif text-2xl font-semibold text-[#5a4033]">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[#7a6457]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PhotoLightbox({
  photoUrl,
  title,
  caption,
  date,
  onClose,
}: {
  photoUrl: string | null;
  title?: string;
  caption?: string;
  date?: string;
  onClose: () => void;
}) {
  if (!photoUrl) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2f2018]/85 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative max-h-[92vh] max-w-4xl overflow-auto rounded-lg bg-[#FFFDF9] p-4 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 rounded-full bg-[#F2E9DC] p-2 text-[#5a4033] hover:bg-[#D8C8B8]"
          aria-label="Close photo viewer"
        >
          <X className="h-5 w-5" />
        </button>
        <img
          src={photoUrl}
          alt={title || 'Scrapbook photograph'}
          className="mx-auto max-h-[70vh] w-auto rounded object-contain"
        />
        {(title || caption || date) && (
          <div className="mt-4 text-center">
            {title && <h4 className="font-serif text-2xl font-semibold text-[#5a4033]">{title}</h4>}
            {caption && <p className="mt-1 text-sm text-[#7a6457]">{caption}</p>}
            {date && <p className="font-hand mt-1 text-xl text-[#8d6d5c]">{date}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
