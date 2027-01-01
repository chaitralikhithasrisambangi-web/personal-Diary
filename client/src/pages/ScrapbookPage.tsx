import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FolderPlus,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmDialog, EmptyState } from '../components/CommonUI';
import { BotanicalSprig } from '../components/FloralDecor';
import { apiFetch, apiUrl, getTodayDateStr, MONTH_NAMES, photoUrl } from '../services/api';
import type { Album, ScrapbookMemory, ScrapbookPhoto } from '../types';

const SUGGESTED_ALBUMS = [
  'Friends',
  'Family',
  'Travel',
  'Food',
  'College Memories',
  'Favourite Pictures',
  'Special Moments',
  'Random Memories',
];

const PHOTOS_PER_PAGE = 6;

interface ScrapbookItem {
  photo: ScrapbookPhoto;
  memory: ScrapbookMemory;
}

interface ScrapbookSpread {
  key: string;
  dateStr: string;
  partIndex: number;
  totalParts: number;
  items: ScrapbookItem[];
  noteMemories: ScrapbookMemory[];
}

function formatScrapbookDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const monthDayYear = d
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    .toUpperCase();
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
  return `${monthDayYear} — ${weekday}`;
}

function formatShortHandDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function readCookie(name: string): string {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : '';
}

function uploadFormWithProgress(
  url: string,
  formData: FormData,
  onProgress: (percent: number) => void
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.withCredentials = true;
    const csrf = readCookie('lytra_csrf');
    if (csrf) xhr.setRequestHeader('X-CSRF-Token', csrf);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          resolve({ ok: true });
        }
      } else {
        try {
          const data = JSON.parse(xhr.responseText);
          reject(new Error(data.error || `Upload failed (${xhr.status})`));
        } catch {
          reject(new Error(`Upload failed (${xhr.status})`));
        }
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading photos.'));
    xhr.send(formData);
  });
}

function tapeClass(idx: number): string {
  if (idx % 3 === 1) return 'washi-tape washi-tape-blue';
  if (idx % 3 === 2) return 'washi-tape washi-tape-mocha';
  return 'washi-tape';
}

function PolaroidPiece({
  item,
  index,
  rotation,
  aspectClass,
  wrapperClass = '',
  onView,
  onDelete,
  onEdit,
}: {
  item: ScrapbookItem;
  index: number;
  rotation: number;
  aspectClass: string;
  wrapperClass?: string;
  onView: () => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const label = item.memory.caption || item.memory.title || '';
  const tapeAngle = index % 2 === 0 ? '-6deg' : '7deg';

  return (
    <figure
      className={`polaroid-frame group relative ${wrapperClass}`}
      style={{ transform: `rotate(${rotation}deg)` }}
    >
      <span
        className={tapeClass(index)}
        style={{ top: '-10px', left: index % 2 === 0 ? '18%' : '55%', transform: `rotate(${tapeAngle})` }}
        aria-hidden="true"
      />
      <div className={`relative overflow-hidden rounded-[2px] bg-[#efe5d7] ${aspectClass}`}>
        <img
          src={photoUrl(item.photo.id)}
          alt={label || 'Scrapbook photograph'}
          className="h-full w-full cursor-pointer object-cover transition duration-300 group-hover:scale-[1.03]"
          onClick={onView}
        />
        <div className="absolute right-2 top-2 flex gap-1.5 opacity-0 transition group-hover:opacity-100">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="rounded-full bg-[#fffdf9]/90 p-1.5 text-[#5a4033] shadow-sm hover:bg-[#fffdf9]"
            title="Edit memory / move album"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="rounded-full bg-[#8a423a]/90 p-1.5 text-[#fffdf9] shadow-sm hover:bg-[#6f332c]"
            title="Delete photograph"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <figcaption className="mt-3 px-1 text-center">
        {label && <p className="font-hand text-2xl leading-snug text-[#5a4033]">{label}</p>}
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2 text-[10px] uppercase tracking-[0.14em] text-[#8d6d5c]">
          <span>{formatShortHandDate(item.memory.memoryDate)}</span>
          {item.memory.album && (
            <span className="rounded-full border border-[#d8c8b8] bg-[#f6efe5] px-2 py-0.5 text-[10px] normal-case tracking-normal text-[#765747]">
              {item.memory.album.name}
            </span>
          )}
        </div>
      </figcaption>
    </figure>
  );
}

export function ScrapbookPage() {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [memories, setMemories] = useState<ScrapbookMemory[]>([]);
  const [selectedAlbum, setSelectedAlbum] = useState<string>('ALL');
  const [filterYear, setFilterYear] = useState<string>('');
  const [filterMonth, setFilterMonth] = useState<string>('');
  const [jumpDate, setJumpDate] = useState<string>('');

  const [viewMode, setViewMode] = useState<'book' | 'cover'>('book');
  const [pageIndex, setPageIndex] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Album management modal
  const [albumModalOpen, setAlbumModalOpen] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<Album | null>(null);
  const [albumName, setAlbumName] = useState('');
  const [albumDescription, setAlbumDescription] = useState('');
  const [savingAlbum, setSavingAlbum] = useState(false);
  const [deleteAlbumTarget, setDeleteAlbumTarget] = useState<Album | null>(null);

  // Add / Edit Memory modal
  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<ScrapbookMemory | null>(null);
  const [memTitle, setMemTitle] = useState('');
  const [memCaption, setMemCaption] = useState('');
  const [memDate, setMemDate] = useState(getTodayDateStr());
  const [memAlbumId, setMemAlbumId] = useState('');
  const [inlineAlbumName, setInlineAlbumName] = useState('');
  const [showInlineAlbum, setShowInlineAlbum] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<Array<{ file: File; previewUrl: string }>>([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [savingMemory, setSavingMemory] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Lightbox viewer
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  // Delete confirmations
  const [deletePhotoTarget, setDeletePhotoTarget] = useState<ScrapbookPhoto | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Touch swipe tracking for mobile page turns
  const touchStartX = useRef<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (selectedAlbum !== 'ALL') params.set('albumId', selectedAlbum);
      if (filterYear) params.set('year', filterYear);
      if (filterMonth) params.set('month', filterMonth);
      const [albumRes, memRes] = await Promise.all([
        apiFetch<{ albums: Album[] }>('/albums'),
        apiFetch<{ memories: ScrapbookMemory[] }>(`/memories?${params.toString()}`),
      ]);
      setAlbums(albumRes.albums);
      setMemories(memRes.memories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load scrapbook.');
    } finally {
      setLoading(false);
    }
  }, [selectedAlbum, filterYear, filterMonth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Cleanup preview object URLs on unmount
  useEffect(() => {
    return () => {
      selectedFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Build chronological dated scrapbook spreads (no empty pages)
  const spreads = useMemo<ScrapbookSpread[]>(() => {
    const byDate = new Map<string, { items: ScrapbookItem[]; noteMemories: ScrapbookMemory[] }>();
    const sortedMemories = [...memories].sort((a, b) => a.memoryDate.localeCompare(b.memoryDate));

    for (const mem of sortedMemories) {
      if (!byDate.has(mem.memoryDate)) {
        byDate.set(mem.memoryDate, { items: [], noteMemories: [] });
      }
      const bucket = byDate.get(mem.memoryDate)!;
      if (mem.photos.length === 0) {
        bucket.noteMemories.push(mem);
      } else {
        for (const p of mem.photos) {
          bucket.items.push({ photo: p, memory: mem });
        }
      }
    }

    const result: ScrapbookSpread[] = [];
    const dates = Array.from(byDate.keys()).sort((a, b) => a.localeCompare(b));
    for (const dateStr of dates) {
      const { items, noteMemories } = byDate.get(dateStr)!;
      if (items.length === 0 && noteMemories.length > 0) {
        result.push({ key: `${dateStr}-0`, dateStr, partIndex: 1, totalParts: 1, items: [], noteMemories });
        continue;
      }
      const totalParts = Math.ceil(items.length / PHOTOS_PER_PAGE);
      for (let i = 0; i < totalParts; i++) {
        result.push({
          key: `${dateStr}-${i}`,
          dateStr,
          partIndex: i + 1,
          totalParts,
          items: items.slice(i * PHOTOS_PER_PAGE, (i + 1) * PHOTOS_PER_PAGE),
          noteMemories: i === 0 ? noteMemories : [],
        });
      }
    }
    return result;
  }, [memories]);

  const totalPhotosCount = useMemo(
    () => memories.reduce((sum, m) => sum + m.photos.length, 0),
    [memories]
  );

  // Flat list of all photos across current filtered view for lightbox prev/next
  const allItems = useMemo<ScrapbookItem[]>(
    () => spreads.flatMap((s) => s.items),
    [spreads]
  );

  // Keep pageIndex within bounds when filters change
  useEffect(() => {
    if (spreads.length === 0) {
      setPageIndex(0);
    } else if (pageIndex >= spreads.length) {
      setPageIndex(spreads.length - 1);
    }
  }, [spreads.length, pageIndex]);

  // Keyboard navigation in lightbox viewer
  useEffect(() => {
    if (viewerIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewerIndex(null);
      if (e.key === 'ArrowRight') setViewerIndex((i) => (i === null ? null : (i + 1) % allItems.length));
      if (e.key === 'ArrowLeft')
        setViewerIndex((i) => (i === null ? null : (i - 1 + allItems.length) % allItems.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewerIndex, allItems.length]);

  const currentSpread = spreads[pageIndex] || null;

  const handleJumpToDate = (dateStr: string) => {
    setJumpDate(dateStr);
    if (!dateStr) return;
    const idx = spreads.findIndex((s) => s.dateStr === dateStr);
    if (idx !== -1) {
      setPageIndex(idx);
      setViewMode('book');
      setError(null);
    } else {
      setError(`No scrapbook memories found for ${formatShortHandDate(dateStr)}.`);
    }
  };

  const addFilesToSelection = (files: FileList | File[]) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const arr = Array.from(files);
    const valid: Array<{ file: File; previewUrl: string }> = [];
    for (const f of arr) {
      if (!allowed.includes(f.type.toLowerCase())) {
        setError(`"${f.name}" is not a supported image format. Use JPG, JPEG, PNG, or WEBP.`);
        continue;
      }
      valid.push({ file: f, previewUrl: URL.createObjectURL(f) });
    }
    if (valid.length > 0) {
      setError(null);
      setSelectedFiles((prev) => [...prev, ...valid]);
    }
  };

  const removeSelectedFile = (idx: number) => {
    setSelectedFiles((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const openNewMemoryModal = () => {
    selectedFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    setEditingMemory(null);
    setMemTitle('');
    setMemCaption('');
    setMemDate(getTodayDateStr());
    setMemAlbumId(selectedAlbum !== 'ALL' && selectedAlbum !== 'NONE' ? selectedAlbum : '');
    setInlineAlbumName('');
    setShowInlineAlbum(false);
    setSelectedFiles([]);
    setUploadProgress(0);
    setError(null);
    setMemoryModalOpen(true);
  };

  const openEditMemoryModal = (mem: ScrapbookMemory) => {
    selectedFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    setEditingMemory(mem);
    setMemTitle(mem.title);
    setMemCaption(mem.caption);
    setMemDate(mem.memoryDate);
    setMemAlbumId(mem.albumId || '');
    setInlineAlbumName('');
    setShowInlineAlbum(false);
    setSelectedFiles([]);
    setUploadProgress(0);
    setError(null);
    setMemoryModalOpen(true);
  };

  const handleSaveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMemory(true);
    setError(null);
    setSuccessMsg(null);
    setUploadProgress(5);

    try {
      let targetAlbumId = memAlbumId || '';
      if (showInlineAlbum && inlineAlbumName.trim()) {
        const albumRes = await apiFetch<{ album: Album }>('/albums', {
          method: 'POST',
          body: { name: inlineAlbumName.trim(), description: '' },
        });
        targetAlbumId = albumRes.album.id;
      }

      if (editingMemory) {
        await apiFetch(`/memories/${editingMemory.id}`, {
          method: 'PATCH',
          body: {
            title: memTitle.trim(),
            caption: memCaption.trim(),
            memoryDate: memDate,
            albumId: targetAlbumId || null,
          },
        });
        if (selectedFiles.length > 0) {
          const fd = new FormData();
          selectedFiles.forEach((s) => fd.append('photos', s.file));
          await uploadFormWithProgress(apiUrl(`/memories/${editingMemory.id}/photos`), fd, setUploadProgress);
        } else {
          setUploadProgress(100);
        }
        setSuccessMsg('Memory updated.');
      } else {
        if (selectedFiles.length === 0) {
          throw new Error('Please select at least one photograph to add to your scrapbook.');
        }
        const fd = new FormData();
        fd.append('title', memTitle.trim());
        fd.append('caption', memCaption.trim());
        fd.append('description', '');
        fd.append('memoryDate', memDate);
        if (targetAlbumId) fd.append('albumId', targetAlbumId);
        selectedFiles.forEach((s) => fd.append('photos', s.file));
        await uploadFormWithProgress(apiUrl('/memories'), fd, setUploadProgress);
        setSuccessMsg(
          `${selectedFiles.length} ${selectedFiles.length === 1 ? 'photograph' : 'photographs'} pasted into your scrapbook for ${formatShortHandDate(memDate)}.`
        );
      }

      selectedFiles.forEach((s) => URL.revokeObjectURL(s.previewUrl));
      setSelectedFiles([]);
      setMemoryModalOpen(false);
      await loadData();
      setViewMode('book');
      // Navigate to the saved date's page after state updates
      setTimeout(() => {
        setJumpDate(memDate);
      }, 60);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setSavingMemory(false);
      setUploadProgress(0);
    }
  };

  // Auto-focus page matching jumpDate after a new memory upload
  useEffect(() => {
    if (!jumpDate) return;
    const idx = spreads.findIndex((s) => s.dateStr === jumpDate);
    if (idx !== -1) setPageIndex(idx);
  }, [jumpDate, spreads]);

  const handleSaveAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!albumName.trim()) return;
    setSavingAlbum(true);
    setError(null);
    try {
      if (editingAlbum) {
        await apiFetch(`/albums/${editingAlbum.id}`, {
          method: 'PATCH',
          body: { name: albumName.trim(), description: albumDescription.trim() },
        });
        setSuccessMsg('Album renamed.');
      } else {
        await apiFetch('/albums', {
          method: 'POST',
          body: { name: albumName.trim(), description: albumDescription.trim() },
        });
        setSuccessMsg(`Album "${albumName.trim()}" created.`);
      }
      setAlbumModalOpen(false);
      setEditingAlbum(null);
      setAlbumName('');
      setAlbumDescription('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save album.');
    } finally {
      setSavingAlbum(false);
    }
  };

  const handleDeleteAlbum = async () => {
    if (!deleteAlbumTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/albums/${deleteAlbumTarget.id}`, { method: 'DELETE' });
      if (selectedAlbum === deleteAlbumTarget.id) setSelectedAlbum('ALL');
      setDeleteAlbumTarget(null);
      setSuccessMsg('Album deleted. All photographs were kept safely in your scrapbook.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete album.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDeletePhoto = async () => {
    if (!deletePhotoTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/photos/${deletePhotoTarget.id}`, { method: 'DELETE' });
      setDeletePhotoTarget(null);
      setViewerIndex(null);
      setSuccessMsg('Photograph removed.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete photograph.');
    } finally {
      setDeleting(false);
    }
  };

  const openViewerForPhoto = (photoId: string) => {
    const idx = allItems.findIndex((i) => i.photo.id === photoId);
    if (idx !== -1) setViewerIndex(idx);
  };

  const renderCollage = (items: ScrapbookItem[]) => {
    const count = items.length;
    const renderPiece = (item: ScrapbookItem, idx: number, rotation: number, aspect: string, cls = '') => (
      <PolaroidPiece
        key={item.photo.id}
        item={item}
        index={idx}
        rotation={rotation}
        aspectClass={aspect}
        wrapperClass={cls}
        onView={() => openViewerForPhoto(item.photo.id)}
        onEdit={() => openEditMemoryModal(item.memory)}
        onDelete={() => setDeletePhotoTarget(item.photo)}
      />
    );

    if (count === 1) {
      return (
        <div className="mx-auto max-w-md py-4">
          {renderPiece(items[0], 0, -1.2, 'aspect-[4/3]')}
        </div>
      );
    }
    if (count === 2) {
      return (
        <div className="grid items-center gap-8 py-4 md:grid-cols-2 md:gap-10">
          {renderPiece(items[0], 0, -2.2, 'aspect-[4/5]', 'md:mt-2')}
          {renderPiece(items[1], 1, 2, 'aspect-[4/3]', 'md:mt-10')}
        </div>
      );
    }
    if (count === 3) {
      return (
        <div className="grid items-start gap-8 py-2 lg:grid-cols-12">
          <div className="lg:col-span-7">
            {renderPiece(items[0], 0, -1.5, 'aspect-[4/3]')}
          </div>
          <div className="grid gap-7 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            {renderPiece(items[1], 1, 2.2, 'aspect-[4/3]')}
            {renderPiece(items[2], 2, -1.8, 'aspect-[5/4]')}
          </div>
        </div>
      );
    }
    if (count === 4) {
      return (
        <div className="grid items-start gap-8 py-2 md:grid-cols-12">
          <div className="md:col-span-6">{renderPiece(items[0], 0, -1.8, 'aspect-[4/3]')}</div>
          <div className="md:col-span-6 md:pt-8">{renderPiece(items[1], 1, 1.9, 'aspect-[4/5]')}</div>
          <div className="md:col-span-5 md:-mt-6">{renderPiece(items[2], 2, 1.5, 'aspect-[4/3]')}</div>
          <div className="md:col-span-7">{renderPiece(items[3], 3, -1.4, 'aspect-[16/10]')}</div>
        </div>
      );
    }
    if (count === 5) {
      return (
        <div className="grid items-start gap-7 py-2 md:grid-cols-12">
          <div className="md:col-span-5">{renderPiece(items[0], 0, -2, 'aspect-[4/5]')}</div>
          <div className="md:col-span-7 md:pt-4">{renderPiece(items[1], 1, 1.4, 'aspect-[16/10]')}</div>
          <div className="md:col-span-4">{renderPiece(items[2], 2, 2.1, 'aspect-square')}</div>
          <div className="md:col-span-4 md:pt-6">{renderPiece(items[3], 3, -1.7, 'aspect-[4/3]')}</div>
          <div className="md:col-span-4">{renderPiece(items[4], 4, 1.2, 'aspect-[4/3]')}</div>
        </div>
      );
    }
    // 6 photos per spread
    const rotations = [-1.8, 1.6, -1.1, 2.1, -1.5, 1.3];
    const aspects = ['aspect-[4/3]', 'aspect-[4/5]', 'aspect-square', 'aspect-[4/3]', 'aspect-[5/4]', 'aspect-[4/3]'];
    return (
      <div className="grid items-start gap-7 py-2 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, idx) =>
          renderPiece(item, idx, rotations[idx % rotations.length], aspects[idx % aspects.length], idx % 2 === 1 ? 'lg:mt-6' : '')
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-[#D8C8B8]/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-hand text-2xl text-[#8d6d5c]">private vintage memory book</p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#5a4033] sm:text-4xl">
            Scrapbook of Memories
          </h1>
          <p className="mt-1 text-sm italic text-[#7a6457]">
            A little collection of moments I never want to forget.
          </p>
          <p className="mt-2 text-xs font-medium uppercase tracking-[0.16em] text-[#8d6d5c]">
            {memories.length} {memories.length === 1 ? 'saved memory' : 'saved memories'} · {totalPhotosCount}{' '}
            {totalPhotosCount === 1 ? 'photograph' : 'photographs'} · {spreads.length}{' '}
            {spreads.length === 1 ? 'page' : 'pages'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setViewMode((v) => (v === 'cover' ? 'book' : 'cover'))}
            className="journal-btn-secondary"
          >
            <BookOpen className="h-4 w-4" />
            {viewMode === 'cover' ? 'Open Book' : 'Scrapbook Cover'}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingAlbum(null);
              setAlbumName('');
              setAlbumDescription('');
              setAlbumModalOpen(true);
            }}
            className="journal-btn-secondary"
          >
            <FolderPlus className="h-4 w-4" />
            New Album
          </button>
          <button type="button" onClick={openNewMemoryModal} className="journal-btn-primary">
            <Plus className="h-4 w-4" />
            Add Memory
          </button>
        </div>
      </header>

      {/* Status Messages */}
      {successMsg && (
        <div className="flex items-center justify-between rounded-xl border border-[#9ab099] bg-[#f4f8f3] px-4 py-2.5 text-sm text-[#3c623b]">
          <span>{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg(null)} aria-label="Dismiss message">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-[#c9918b] bg-[#fdf3f2] px-4 py-2.5 text-sm text-[#8a423a]">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Albums & Filters Bar */}
      <div className="vintage-card-soft space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedAlbum('ALL')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              selectedAlbum === 'ALL'
                ? 'bg-[#765747] text-[#FFFDF9]'
                : 'border border-[#D8C8B8] bg-[#FFFDF9] text-[#5a4033] hover:bg-[#F2E9DC]'
            }`}
          >
            All Photos
          </button>
          {albums.map((a) => (
            <div key={a.id} className="inline-flex items-center rounded-full border border-[#D8C8B8] bg-[#FFFDF9] overflow-hidden">
              <button
                type="button"
                onClick={() => setSelectedAlbum(a.id)}
                className={`px-3 py-1.5 text-xs font-medium transition ${
                  selectedAlbum === a.id
                    ? 'bg-[#765747] text-[#FFFDF9]'
                    : 'text-[#5a4033] hover:bg-[#F2E9DC]'
                }`}
              >
                {a.name} ({a._count?.memories ?? 0})
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingAlbum(a);
                  setAlbumName(a.name);
                  setAlbumDescription(a.description);
                  setAlbumModalOpen(true);
                }}
                className="px-1.5 py-1.5 text-[#8d6d5c] hover:bg-[#F2E9DC] hover:text-[#5a4033]"
                title={`Rename ${a.name}`}
              >
                <Edit3 className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setDeleteAlbumTarget(a)}
                className="pr-2 pl-1 py-1.5 text-[#8d6d5c] hover:bg-[#fdf3f2] hover:text-[#8a423a]"
                title={`Delete ${a.name}`}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={filterMonth}
            onChange={(e) => {
              setFilterMonth(e.target.value);
              setPageIndex(0);
            }}
            className="journal-input w-auto py-1.5 text-xs"
            aria-label="Filter by month"
          >
            <option value="">All Months</option>
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>

          <input
            type="number"
            placeholder="Year"
            value={filterYear}
            onChange={(e) => {
              setFilterYear(e.target.value);
              setPageIndex(0);
            }}
            className="journal-input w-24 py-1.5 text-xs"
            aria-label="Filter by year"
          />

          <div className="flex items-center gap-1.5 text-xs text-[#7a6457]">
            <span>Open date:</span>
            <input
              type="date"
              value={jumpDate}
              onChange={(e) => handleJumpToDate(e.target.value)}
              className="journal-input w-auto py-1.5 text-xs"
              aria-label="Jump to date"
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="flex items-center justify-center py-24 text-[#765747]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Opening your memory book...
        </div>
      ) : spreads.length === 0 ? (
        <EmptyState
          icon={<Camera className="h-6 w-6" />}
          title="Your memory book is waiting for its first page"
          description="Upload one photograph or a handful of favourites. Every memory date automatically becomes its own vintage scrapbook page."
          action={
            <button type="button" onClick={openNewMemoryModal} className="journal-btn-primary">
              <Upload className="h-4 w-4" />
              Add First Memory
            </button>
          }
        />
      ) : viewMode === 'cover' ? (
        /* Scrapbook Cover View */
        <section className="scrapbook-spread mx-auto max-w-3xl p-8 text-center sm:p-14 scrapbook-page-turn">
          <span className="scrapbook-stamp">Vol. {new Date().getFullYear()}</span>
          <h2 className="mt-6 font-serif text-4xl font-semibold text-[#5a4033] sm:text-5xl">
            Scrapbook of Memories
          </h2>
          <p className="font-hand mt-2 text-2xl text-[#8d6d5c]">
            A little collection of moments I never want to forget.
          </p>
          <BotanicalSprig className="mx-auto my-6 h-8 w-40 opacity-85" />
          <p className="text-xs uppercase tracking-[0.2em] text-[#7a6457]">
            {spreads.length} {spreads.length === 1 ? 'dated page' : 'dated pages'} · {totalPhotosCount}{' '}
            {totalPhotosCount === 1 ? 'photograph' : 'photographs'}
          </p>

          {/* Quick table of contents */}
          <div className="mx-auto mt-7 flex max-w-xl flex-wrap justify-center gap-2">
            {spreads.map((s, idx) => (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  setPageIndex(idx);
                  setViewMode('book');
                }}
                className="rounded-full border border-[#d8c8b8] bg-[#fffdf9]/85 px-3 py-1 text-xs text-[#5a4033] transition hover:border-[#765747] hover:bg-[#f2e9dc]"
              >
                {formatShortHandDate(s.dateStr)}
                {s.totalParts > 1 ? ` (${s.partIndex}/${s.totalParts})` : ''}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setViewMode('book')}
            className="journal-btn-primary mt-8 px-8 py-3"
          >
            <BookOpen className="h-4 w-4" />
            Open Memory Book
          </button>
        </section>
      ) : (
        /* Open Physical Scrapbook Page View */
        currentSpread && (
          <div
            className="space-y-4"
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0].clientX;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null) return;
              const diff = e.changedTouches[0].clientX - touchStartX.current;
              touchStartX.current = null;
              if (diff > 60 && pageIndex > 0) setPageIndex((p) => p - 1);
              if (diff < -60 && pageIndex < spreads.length - 1) setPageIndex((p) => p + 1);
            }}
          >
            <section
              key={currentSpread.key}
              className="scrapbook-spread p-6 sm:p-10 lg:p-12 scrapbook-page-turn"
            >
              {/* Date Label Header */}
              <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-[#c7ae98] pb-4">
                <div>
                  <span className="scrapbook-stamp">
                    {formatScrapbookDate(currentSpread.dateStr)}
                    {currentSpread.totalParts > 1 ? ` · Part ${currentSpread.partIndex}` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-[#8d6d5c]">
                  <span className="font-hand text-xl text-[#765747]">✦ kept with love ♡</span>
                  <span className="rounded-full bg-[#fffdf9]/80 px-2.5 py-0.5 text-[11px] font-medium text-[#765747] border border-[#d8c8b8]">
                    Page {pageIndex + 1} of {spreads.length}
                  </span>
                </div>
              </div>

              {/* Collage Layout */}
              {currentSpread.items.length > 0 && renderCollage(currentSpread.items)}

              {/* Text-only memories on this date */}
              {currentSpread.noteMemories.length > 0 && (
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {currentSpread.noteMemories.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-dashed border-[#c7ae98] bg-[#fffdf9]/80 p-4"
                    >
                      {m.title && <h3 className="font-serif text-xl font-semibold text-[#5a4033]">{m.title}</h3>}
                      {m.caption && <p className="font-hand mt-1 text-xl text-[#765747]">{m.caption}</p>}
                    </div>
                  ))}
                </div>
              )}

              {/* Bottom corner sticker */}
              <div className="mt-8 flex items-center justify-between text-xs text-[#8d6d5c]">
                <span>✿ {currentSpread.items.length} {currentSpread.items.length === 1 ? 'photograph' : 'photographs'} on this page</span>
                <button
                  type="button"
                  onClick={() => {
                    openNewMemoryModal();
                    setMemDate(currentSpread.dateStr);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[#c7ae98] bg-[#fffdf9]/80 px-3 py-1 text-xs font-medium text-[#765747] hover:bg-[#f2e9dc]"
                >
                  <ImagePlus className="h-3.5 w-3.5" /> Add photo to this date
                </button>
              </div>
            </section>

            {/* Book Page Navigation Controls */}
            <nav className="flex flex-wrap items-center justify-between gap-3 pt-1" aria-label="Scrapbook pages">
              <button
                type="button"
                disabled={pageIndex <= 0}
                onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                className="journal-btn-secondary disabled:opacity-45"
              >
                <ChevronLeft className="h-4 w-4" /> Previous Page
              </button>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {spreads.map((s, idx) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setPageIndex(idx)}
                    className={`h-8 min-w-8 rounded-full px-2 text-xs font-medium transition ${
                      idx === pageIndex
                        ? 'bg-[#765747] text-[#fffdf9] shadow-sm'
                        : 'border border-[#d8c8b8] bg-[#fffdf9] text-[#5a4033] hover:bg-[#f2e9dc]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={pageIndex >= spreads.length - 1}
                onClick={() => setPageIndex((p) => Math.min(spreads.length - 1, p + 1))}
                className="journal-btn-secondary disabled:opacity-45"
              >
                Next Page <ChevronRight className="h-4 w-4" />
              </button>
            </nav>
          </div>
        )
      )}

      {/* Add / Edit Memory Upload Modal */}
      {memoryModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#38271e]/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="vintage-card max-h-[92vh] w-full max-w-xl overflow-y-auto p-6 sm:p-7 notebook-fade-in">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-serif text-3xl font-semibold text-[#5a4033]">
                {editingMemory ? 'Edit Memory & Album' : 'Add to Scrapbook'}
              </h3>
              <button
                type="button"
                onClick={() => setMemoryModalOpen(false)}
                className="rounded-lg p-1.5 text-[#7a6457] hover:bg-[#F2E9DC]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMemory} className="space-y-4">
              {/* Drag & Drop Upload Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (e.dataTransfer.files?.length) addFilesToSelection(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${
                  dragActive
                    ? 'border-[#765747] bg-[#f2e9dc]'
                    : 'border-[#c7ae98] bg-[#fffdf9] hover:bg-[#f7f0e6]'
                }`}
              >
                <Upload className="mx-auto mb-2 h-7 w-7 text-[#765747]" />
                <p className="text-sm font-medium text-[#5a4033]">
                  Drop photos here or tap to browse
                </p>
                <p className="mt-1 text-xs text-[#8d6d5c]">
                  JPG, JPEG, PNG, or WEBP · Multiple photographs allowed
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) addFilesToSelection(e.target.files);
                    e.target.value = '';
                  }}
                />
              </div>

              {/* Instant Previews */}
              {selectedFiles.length > 0 && (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {selectedFiles.map((item, idx) => (
                    <div key={`${item.file.name}-${idx}`} className="relative aspect-square overflow-hidden rounded-lg border border-[#d8c8b8] bg-[#f2e9dc]">
                      <img src={item.previewUrl} alt={item.file.name} className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeSelectedFile(idx)}
                        className="absolute right-1 top-1 rounded-full bg-[#38271e]/80 p-1 text-[#fffdf9]"
                        aria-label={`Remove ${item.file.name}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                    Memory Date
                  </label>
                  <input
                    type="date"
                    required
                    value={memDate}
                    onChange={(e) => setMemDate(e.target.value)}
                    className="journal-input"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-medium uppercase tracking-wider text-[#765747]">
                      Album (optional)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowInlineAlbum((s) => !s)}
                      className="text-[11px] font-medium text-[#765747] underline"
                    >
                      {showInlineAlbum ? 'Choose existing' : '+ Create new'}
                    </button>
                  </div>
                  {showInlineAlbum ? (
                    <input
                      type="text"
                      value={inlineAlbumName}
                      onChange={(e) => setInlineAlbumName(e.target.value)}
                      placeholder="New album name..."
                      className="journal-input"
                    />
                  ) : (
                    <select
                      value={memAlbumId}
                      onChange={(e) => setMemAlbumId(e.target.value)}
                      className="journal-input"
                    >
                      <option value="">No album</option>
                      {albums.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Title (optional)
                </label>
                <input
                  type="text"
                  value={memTitle}
                  onChange={(e) => setMemTitle(e.target.value)}
                  className="journal-input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Caption (optional)
                </label>
                <input
                  type="text"
                  value={memCaption}
                  onChange={(e) => setMemCaption(e.target.value)}
                  className="journal-input font-hand text-xl"
                />
              </div>

              {/* Upload progress */}
              {savingMemory && uploadProgress > 0 && (
                <div>
                  <div className="mb-1 flex justify-between text-xs text-[#765747]">
                    <span>Pasting photographs onto your page...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#f2e9dc]">
                    <div
                      className="h-full rounded-full bg-[#765747] transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setMemoryModalOpen(false)} className="journal-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={savingMemory} className="journal-btn-primary">
                  {savingMemory && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingMemory ? 'Save Changes' : 'Paste Into Scrapbook'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Rename Album Modal */}
      {albumModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#38271e]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="vintage-card w-full max-w-md p-6 notebook-fade-in">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-serif text-2xl font-semibold text-[#5a4033]">
                {editingAlbum ? 'Rename Album' : 'Create Album'}
              </h3>
              <button
                type="button"
                onClick={() => setAlbumModalOpen(false)}
                className="rounded-lg p-1 text-[#7a6457]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAlbum} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Album Name
                </label>
                <input
                  type="text"
                  required
                  value={albumName}
                  onChange={(e) => setAlbumName(e.target.value)}
                  className="journal-input"
                />
              </div>

              {!editingAlbum && (
                <div>
                  <p className="mb-2 text-[11px] uppercase tracking-wider text-[#8d6d5c]">Suggestions</p>
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTED_ALBUMS.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setAlbumName(name)}
                        className="rounded-full border border-[#d8c8b8] bg-[#f7f0e6] px-2.5 py-1 text-xs text-[#5a4033] hover:bg-[#ede1d2]"
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Description (optional)
                </label>
                <textarea
                  rows={2}
                  value={albumDescription}
                  onChange={(e) => setAlbumDescription(e.target.value)}
                  className="journal-input"
                />
              </div>

              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setAlbumModalOpen(false)} className="journal-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={savingAlbum} className="journal-btn-primary">
                  {savingAlbum && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingAlbum ? 'Save Name' : 'Create Album'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full-Size Photo Viewer with Prev/Next */}
      {viewerIndex !== null && allItems[viewerIndex] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2b1e16]/88 p-4 backdrop-blur-sm"
          onClick={() => setViewerIndex(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative max-h-[94vh] w-full max-w-4xl rounded-xl bg-[#fffdf9] p-4 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setViewerIndex(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-[#f2e9dc] p-2 text-[#5a4033] hover:bg-[#d8c8b8]"
              aria-label="Close viewer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="relative flex items-center justify-center">
              {allItems.length > 1 && (
                <button
                  type="button"
                  onClick={() => setViewerIndex((viewerIndex - 1 + allItems.length) % allItems.length)}
                  className="absolute left-1 rounded-full bg-[#fffdf9]/90 p-2 text-[#5a4033] shadow-md hover:bg-[#f2e9dc]"
                  aria-label="Previous photo"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}

              <img
                src={photoUrl(allItems[viewerIndex].photo.id)}
                alt={allItems[viewerIndex].memory.caption || allItems[viewerIndex].memory.title || 'Photograph'}
                className="mx-auto max-h-[70vh] w-auto rounded object-contain"
              />

              {allItems.length > 1 && (
                <button
                  type="button"
                  onClick={() => setViewerIndex((viewerIndex + 1) % allItems.length)}
                  className="absolute right-1 rounded-full bg-[#fffdf9]/90 p-2 text-[#5a4033] shadow-md hover:bg-[#f2e9dc]"
                  aria-label="Next photo"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            <div className="mt-4 text-center">
              {(allItems[viewerIndex].memory.caption || allItems[viewerIndex].memory.title) && (
                <p className="font-hand text-3xl text-[#5a4033]">
                  {allItems[viewerIndex].memory.caption || allItems[viewerIndex].memory.title}
                </p>
              )}
              <p className="mt-1 text-xs uppercase tracking-[0.16em] text-[#8d6d5c]">
                {formatScrapbookDate(allItems[viewerIndex].memory.memoryDate)}
                {allItems[viewerIndex].memory.album ? ` · ${allItems[viewerIndex].memory.album.name}` : ''}
                {` · ${viewerIndex + 1} / ${allItems.length}`}
              </p>
              <div className="mt-3 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const m = allItems[viewerIndex].memory;
                    setViewerIndex(null);
                    openEditMemoryModal(m);
                  }}
                  className="journal-btn-secondary py-1.5 text-xs"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit / Move Album
                </button>
                <button
                  type="button"
                  onClick={() => setDeletePhotoTarget(allItems[viewerIndex].photo)}
                  className="journal-btn-danger py-1.5 text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete Photo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteAlbumTarget)}
        title="Delete Album"
        message={`Delete the album "${deleteAlbumTarget?.name || ''}"? Your photographs will NOT be deleted—they will remain safely in your scrapbook.`}
        confirmLabel="Delete Album"
        onConfirm={handleDeleteAlbum}
        onCancel={() => setDeleteAlbumTarget(null)}
        loading={deleting}
      />

      <ConfirmDialog
        open={Boolean(deletePhotoTarget)}
        title="Delete Photograph"
        message={`Permanently delete "${deletePhotoTarget?.originalName || ''}" from your scrapbook storage?`}
        confirmLabel="Delete Photo"
        onConfirm={handleDeletePhoto}
        onCancel={() => setDeletePhotoTarget(null)}
        loading={deleting}
      />
    </div>
  );
}
