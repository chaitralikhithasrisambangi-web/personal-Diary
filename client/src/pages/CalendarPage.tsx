import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Camera, ChevronLeft, ChevronRight, Feather, Loader2 } from 'lucide-react';
import { PageHeader, PhotoLightbox } from '../components/CommonUI';
import { apiFetch, formatReadableDate, getTodayDateStr, MONTH_NAMES } from '../services/api';
import type { CalendarDayMarker, DailyEntry, ScrapbookMemory } from '../types';

export function CalendarPage() {
  const todayStr = getTodayDateStr();
  const [todayY, todayM] = todayStr.split('-').map(Number);

  const [year, setYear] = useState(todayY);
  const [month, setMonth] = useState(todayM);
  const [markers, setMarkers] = useState<Record<string, CalendarDayMarker>>({});
  const [loading, setLoading] = useState(true);

  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [dayEntry, setDayEntry] = useState<DailyEntry | null>(null);
  const [dayMemories, setDayMemories] = useState<ScrapbookMemory[]>([]);
  const [loadingDay, setLoadingDay] = useState(false);

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const loadMonth = useCallback(async (y: number, m: number) => {
    setLoading(true);
    try {
      const data = await apiFetch<{ days: CalendarDayMarker[] }>(`/calendar?year=${y}&month=${m}`);
      const map: Record<string, CalendarDayMarker> = {};
      data.days.forEach((d) => {
        map[d.date] = d;
      });
      setMarkers(map);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDay = useCallback(async (dateStr: string) => {
    setLoadingDay(true);
    try {
      const data = await apiFetch<{ entry: DailyEntry | null; memories: ScrapbookMemory[] }>(
        `/calendar/day/${dateStr}`
      );
      setDayEntry(data.entry);
      setDayMemories(data.memories);
    } finally {
      setLoadingDay(false);
    }
  }, []);

  useEffect(() => {
    loadMonth(year, month);
  }, [year, month, loadMonth]);

  useEffect(() => {
    loadDay(selectedDate);
  }, [selectedDate, loadDay]);

  const goPrev = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNext = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: Array<{ day: number | null; dateStr: string }> = [];

  for (let i = 0; i < firstWeekday; i++) {
    cells.push({ day: null, dateStr: `empty-${i}` });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, dateStr });
  }

  return (
    <div>
      <PageHeader
        eyebrow="Interactive Timeline"
        title="Memory Calendar"
        subtitle="Explore recorded diary pages and Polaroid memories across months and years."
      />

      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        {/* Calendar Card */}
        <section className="vintage-card p-5 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                className="rounded-xl border border-[#D8C8B8] bg-[#FFFDF9] p-2 text-[#5a4033] hover:bg-[#F2E9DC]"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goNext}
                className="rounded-xl border border-[#D8C8B8] bg-[#FFFDF9] p-2 text-[#5a4033] hover:bg-[#F2E9DC]"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="journal-input w-auto py-1.5 text-sm font-medium"
                aria-label="Select month"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1990}
                max={2200}
                value={year}
                onChange={(e) => setYear(Number(e.target.value) || 2027)}
                className="journal-input w-24 py-1.5 text-sm font-medium"
                aria-label="Select year"
              />
            </div>
          </div>

          <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wider text-[#8d6d5c]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20 text-[#765747]">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Loading calendar...
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {cells.map((cell) => {
                if (!cell.day) {
                  return <div key={cell.dateStr} className="aspect-square" />;
                }
                const marker = markers[cell.dateStr];
                const isSelected = selectedDate === cell.dateStr;
                const isToday = todayStr === cell.dateStr;
                const hasAny = Boolean(marker?.hasDiary || marker?.hasPhotos);

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedDate(cell.dateStr)}
                    className={`relative flex aspect-square flex-col items-center justify-center rounded-xl border text-sm transition ${
                      isSelected
                        ? 'border-[#765747] bg-[#765747] font-semibold text-[#FFFDF9] shadow-sm'
                        : hasAny
                          ? 'border-[#C7AE98] bg-[#F2E9DC] font-medium text-[#463329] hover:border-[#765747]'
                          : 'border-[#D8C8B8]/50 bg-[#FFFDF9] text-[#8d6d5c] hover:bg-[#F2E9DC]/50'
                    } ${isToday && !isSelected ? 'ring-2 ring-[#765747]/40' : ''}`}
                  >
                    <span>{cell.day}</span>
                    {hasAny && (
                      <span className="mt-1 flex items-center gap-1">
                        {marker?.hasDiary && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? 'bg-[#FFFDF9]' : 'bg-[#765747]'
                            }`}
                            title="Diary entry"
                          />
                        )}
                        {marker?.hasPhotos && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? 'bg-[#D8C8B8]' : 'bg-[#b58763]'
                            }`}
                            title="Scrapbook photos"
                          />
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-[#D8C8B8]/60 pt-4 text-xs text-[#7a6457]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#765747]" /> Diary Entry
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#b58763]" /> Scrapbook Photo
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border border-[#C7AE98] bg-[#F2E9DC]" /> Recorded Day
            </span>
          </div>
        </section>

        {/* Selected Day Details */}
        <section className="vintage-card flex flex-col p-6">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#8d6d5c]">
            Selected Date
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-[#5a4033]">
            {formatReadableDate(selectedDate)}
          </h2>

          {loadingDay ? (
            <div className="flex flex-1 items-center justify-center py-12 text-[#765747]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Opening memories...
            </div>
          ) : (
            <div className="mt-5 flex-1 space-y-5">
              {dayEntry ? (
                <div className="rounded-xl border border-[#C7AE98] bg-[#F2E9DC]/55 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#5a4033]">
                    <BookOpen className="h-4 w-4 text-[#765747]" />
                    Diary Entry Recorded
                  </div>
                  {dayEntry.lifeJournal?.dearDiary && (
                    <p className="mt-2 line-clamp-4 font-serif text-base italic text-[#463329]">
                      &ldquo;{dayEntry.lifeJournal.dearDiary}&rdquo;
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-[#765747]">
                    {dayEntry.wellness?.exercised && (
                      <span className="rounded-full bg-[#FFFDF9] px-2 py-0.5">Exercised</span>
                    )}
                    {dayEntry.adventure?.wentOutside && (
                      <span className="rounded-full bg-[#FFFDF9] px-2 py-0.5">
                        Outing{dayEntry.adventure.destination ? `: ${dayEntry.adventure.destination}` : ''}
                      </span>
                    )}
                    {dayEntry.learning?.learnedNew && (
                      <span className="rounded-full bg-[#FFFDF9] px-2 py-0.5">
                        Learned{dayEntry.learning.title ? `: ${dayEntry.learning.title}` : ''}
                      </span>
                    )}
                  </div>
                  <Link
                    to={`/diary?date=${selectedDate}`}
                    className="journal-btn-secondary mt-4 w-full text-xs"
                  >
                    Open Full Diary Page
                  </Link>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#C7AE98] p-5 text-center">
                  <Feather className="mx-auto mb-2 h-5 w-5 text-[#C7AE98]" />
                  <p className="text-sm text-[#7a6457]">No diary entry for this date yet.</p>
                  <Link
                    to={`/diary?date=${selectedDate}`}
                    className="journal-btn-primary mt-3 text-xs"
                  >
                    Write About This Day
                  </Link>
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#8d6d5c]">
                  <Camera className="h-3.5 w-3.5" />
                  Photographs ({dayMemories.reduce((sum, m) => sum + m.photos.length, 0)})
                </div>
                {dayMemories.length === 0 ? (
                  <p className="text-xs italic text-[#7a6457]">No scrapbook memories for this date.</p>
                ) : (
                  <div className="space-y-3">
                    {dayMemories.map((mem) => (
                      <div key={mem.id} className="rounded-xl border border-[#D8C8B8] bg-[#FFFDF9] p-3">
                        <p className="font-serif text-lg font-semibold text-[#5a4033]">{mem.title}</p>
                        {mem.photos.length > 0 && (
                          <div className="mt-2 grid grid-cols-3 gap-1.5">
                            {mem.photos.map((p) => (
                              <img
                                key={p.id}
                                src={`/api/photos/${p.id}`}
                                alt={mem.title}
                                className="aspect-square cursor-pointer rounded object-cover"
                                onClick={() => setLightboxUrl(`/api/photos/${p.id}`)}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      <PhotoLightbox photoUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
    </div>
  );
}
