import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  BookOpen,
  Camera,
  CheckCircle2,
  Loader2,
  Search,
  Target,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog, EmptyState, PageHeader, PhotoLightbox } from '../components/CommonUI';
import { apiFetch, formatShortDate, MONTH_NAMES } from '../services/api';
import { DREAM_CATEGORIES, LEARNING_CATEGORIES, type Album, type DailyEntry, type Dream, type ScrapbookMemory } from '../types';

interface ArchiveData {
  entries: DailyEntry[];
  dreams: Dream[];
  memories: ScrapbookMemory[];
  albums: Album[];
}

export function ArchivePage() {
  const [section, setSection] = useState('all');
  const [search, setSearch] = useState('');
  const [year, setYear] = useState('');
  const [month, setMonth] = useState('');
  const [category, setCategory] = useState('ALL');
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');

  const [data, setData] = useState<ArchiveData>({ entries: [], dreams: [], memories: [], albums: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'entry' | 'dream' | 'memory';
    id: string;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadArchive = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ section, sort });
      if (search.trim()) params.set('search', search.trim());
      if (year) params.set('year', year);
      if (month) params.set('month', month);
      if (category !== 'ALL') params.set('category', category);
      const res = await apiFetch<ArchiveData>(`/archive?${params.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load archive.');
    } finally {
      setLoading(false);
    }
  }, [section, search, year, month, category, sort]);

  useEffect(() => {
    const t = window.setTimeout(loadArchive, 150);
    return () => window.clearTimeout(t);
  }, [loadArchive]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'entry') await apiFetch(`/diary/${deleteTarget.id}`, { method: 'DELETE' });
      if (deleteTarget.type === 'dream') await apiFetch(`/dreams/${deleteTarget.id}`, { method: 'DELETE' });
      if (deleteTarget.type === 'memory') await apiFetch(`/memories/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadArchive();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete item.');
    } finally {
      setDeleting(false);
    }
  };

  const showEntries = ['all', 'wellness', 'adventures', 'life', 'learning'].includes(section);
  const showDreams = ['all', 'dreams-pending', 'dreams-completed'].includes(section);
  const showMemories = ['all', 'scrapbook'].includes(section);

  const categoryOptions =
    section === 'learning' ? [...LEARNING_CATEGORIES] : [...DREAM_CATEGORIES];

  return (
    <div>
      <PageHeader
        eyebrow="Personal Archive"
        title="Saved Details"
        subtitle="Search, filter, revisit, edit, and curate everything you have kept in Lytra's Diary."
      />

      {/* Search & Filter Bar */}
      <section className="vintage-card mb-6 p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8d6d5c]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search entries, dreams, destinations, notes..."
              className="journal-input pl-9"
            />
          </div>

          <select
            value={section}
            onChange={(e) => {
              setSection(e.target.value);
              setCategory('ALL');
            }}
            className="journal-input"
            aria-label="Filter by section"
          >
            <option value="all">Everything</option>
            <option value="life">Daily Life Entries</option>
            <option value="wellness">Wellness Records</option>
            <option value="adventures">Adventure Records</option>
            <option value="learning">Learning Records</option>
            <option value="dreams-pending">Pending Dreams</option>
            <option value="dreams-completed">Completed Dreams</option>
            <option value="scrapbook">Scrapbook &amp; Photos</option>
          </select>

          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="journal-input"
            aria-label="Filter by month"
          >
            <option value="">All Months</option>
            {MONTH_NAMES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <input
              type="number"
              placeholder="Year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="journal-input w-24"
              aria-label="Filter by year"
            />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as 'newest' | 'oldest')}
              className="journal-input flex-1"
              aria-label="Sort order"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
            </select>
          </div>
        </div>

        {(section === 'learning' || section.startsWith('dreams')) && (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-xs font-medium text-[#765747]">Category:</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="journal-input w-auto py-1.5 text-sm"
            >
              <option value="ALL">All Categories</option>
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {error && (
        <div className="mb-4 rounded-xl border border-[#c9918b] bg-[#fdf3f2] px-4 py-3 text-sm text-[#8a423a]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-[#765747]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Searching your archive...
        </div>
      ) : data.entries.length === 0 && data.dreams.length === 0 && data.memories.length === 0 ? (
        <EmptyState
          icon={<Archive className="h-6 w-6" />}
          title="No archived records found"
          description="Try clearing your filters or write your first diary entry, dream, or scrapbook memory."
        />
      ) : (
        <div className="space-y-8">
          {/* Diary Entries */}
          {showEntries && data.entries.length > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 font-serif text-2xl font-semibold text-[#5a4033]">
                <BookOpen className="h-5 w-5 text-[#765747]" />
                Diary Entries ({data.entries.length})
              </h2>
              <div className="space-y-3">
                {data.entries.map((e) => (
                  <article key={e.id} className="vintage-card p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-serif text-2xl font-semibold text-[#5a4033]">
                          {formatShortDate(e.entryDate)}
                        </h3>
                        <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-[#765747]">
                          {e.wellness?.exercised && (
                            <span className="rounded-full bg-[#F2E9DC] px-2.5 py-0.5">
                              Exercise: {e.wellness.exerciseType || 'Yes'}
                            </span>
                          )}
                          {e.adventure?.wentOutside && (
                            <span className="rounded-full bg-[#F2E9DC] px-2.5 py-0.5">
                              Adventure: {e.adventure.destination || 'Went out'}
                            </span>
                          )}
                          {e.learning?.learnedNew && (
                            <span className="rounded-full bg-[#F2E9DC] px-2.5 py-0.5">
                              Discovery: {e.learning.title || e.learning.category || 'Yes'}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Link to={`/diary?date=${e.entryDate}`} className="journal-btn-secondary py-1.5 text-xs">
                          Open / Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: 'entry',
                              id: e.id,
                              label: `diary entry for ${e.entryDate}`,
                            })
                          }
                          className="rounded-xl border border-[#e3c4c0] px-2.5 py-1.5 text-xs text-[#8a423a] hover:bg-[#fdf3f2]"
                          aria-label="Delete entry"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {e.lifeJournal?.dearDiary && (
                      <p className="mt-3 line-clamp-3 font-serif text-base italic text-[#463329]">
                        &ldquo;{e.lifeJournal.dearDiary}&rdquo;
                      </p>
                    )}
                    {section === 'wellness' && e.wellness && (
                      <p className="mt-2 text-sm text-[#7a6457]">
                        Mood: {e.wellness.howWasMyDay || '—'} · Notes: {e.wellness.notes || e.wellness.otherActivities || '—'}
                      </p>
                    )}
                    {section === 'adventures' && e.adventure && (
                      <p className="mt-2 text-sm text-[#7a6457]">
                        {e.adventure.experience || e.adventure.memorableMoments || e.adventure.activities || '—'}
                      </p>
                    )}
                    {section === 'learning' && e.learning && (
                      <p className="mt-2 text-sm text-[#7a6457]">
                        {e.learning.whatLearned || e.learning.notes || '—'}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Dreams */}
          {showDreams && data.dreams.length > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 font-serif text-2xl font-semibold text-[#5a4033]">
                <Target className="h-5 w-5 text-[#765747]" />
                Dreams ({data.dreams.length})
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {data.dreams.map((d) => (
                  <article key={d.id} className="vintage-card flex items-start justify-between gap-3 p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        {d.completed && <CheckCircle2 className="h-4 w-4 text-[#3c623b]" />}
                        <h3 className={`font-serif text-xl font-semibold ${d.completed ? 'text-[#5b7159] line-through' : 'text-[#5a4033]'}`}>
                          {d.title}
                        </h3>
                      </div>
                      <p className="mt-1 text-xs text-[#7a6457]">
                        {d.category} · {d.year}
                        {d.targetDate ? ` · Target ${formatShortDate(d.targetDate)}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ type: 'dream', id: d.id, label: d.title })}
                      className="rounded-lg p-1.5 text-[#8a423a] hover:bg-[#fdf3f2]"
                      aria-label="Delete dream"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Scrapbook Memories */}
          {showMemories && data.memories.length > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 font-serif text-2xl font-semibold text-[#5a4033]">
                <Camera className="h-5 w-5 text-[#765747]" />
                Scrapbook Memories ({data.memories.length})
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.memories.map((m) => (
                  <article key={m.id} className="vintage-card p-4">
                    {m.photos[0] && (
                      <img
                        src={`/api/photos/${m.photos[0].id}`}
                        alt={m.title}
                        className="mb-3 aspect-[4/3] w-full cursor-pointer rounded-lg object-cover"
                        onClick={() => setLightboxUrl(`/api/photos/${m.photos[0].id}`)}
                      />
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-serif text-xl font-semibold text-[#5a4033]">{m.title}</h3>
                        <p className="text-xs text-[#8d6d5c]">
                          {formatShortDate(m.memoryDate)}
                          {m.album ? ` · ${m.album.name}` : ''}
                          {` · ${m.photos.length} photo${m.photos.length === 1 ? '' : 's'}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ type: 'memory', id: m.id, label: m.title })}
                        className="rounded-lg p-1.5 text-[#8a423a] hover:bg-[#fdf3f2]"
                        aria-label="Delete memory"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <PhotoLightbox photoUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Archived Item"
        message={`Permanently delete "${deleteTarget?.label || ''}"? This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
}
