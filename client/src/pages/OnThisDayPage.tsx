import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Loader2 } from 'lucide-react';
import { EmptyState, PageHeader, PhotoLightbox } from '../components/CommonUI';
import { apiFetch, formatReadableDate, formatShortDate, getTodayDateStr } from '../services/api';
import type { DailyEntry, ScrapbookMemory } from '../types';

interface OnThisDayResponse {
  date: string;
  month: number;
  day: number;
  year: number;
  entries: DailyEntry[];
  memories: ScrapbookMemory[];
}

export function OnThisDayPage() {
  const [date, setDate] = useState(getTodayDateStr());
  const [data, setData] = useState<OnThisDayResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    apiFetch<OnThisDayResponse>(`/on-this-day?date=${date}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [date]);

  return (
    <div>
      <PageHeader
        eyebrow="Nostalgia"
        title="On This Day"
        subtitle="Revisit pages and photographs from the same date in previous years."
        action={
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="journal-input w-auto py-2 text-sm"
            aria-label="Choose date"
          />
        }
      />

      {loading ? (
        <div className="flex items-center justify-center py-20 text-[#765747]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Looking back through previous years...
        </div>
      ) : !data || (data.entries.length === 0 && data.memories.length === 0) ? (
        <EmptyState
          icon={<Clock className="h-6 w-6" />}
          title="No memories from previous years on this date yet"
          description={`You haven't recorded any memories on this day before ${date.slice(0, 4)}. As the years go by, your cherished past entries and photographs will appear right here.`}
          action={
            <Link to={`/diary?date=${date}`} className="journal-btn-primary">
              Write Today&apos;s Memory for Future You
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {data.entries.map((entry) => (
            <article key={entry.id} className="vintage-card p-6">
              <p className="font-hand text-2xl text-[#8d6d5c]">{entry.year}</p>
              <h3 className="font-serif text-2xl font-semibold text-[#5a4033]">
                {formatReadableDate(entry.entryDate)}
              </h3>
              {entry.lifeJournal?.dearDiary && (
                <p className="mt-3 whitespace-pre-wrap font-serif text-lg leading-relaxed text-[#463329]">
                  {entry.lifeJournal.dearDiary}
                </p>
              )}
              <Link to={`/diary?date=${entry.entryDate}`} className="journal-btn-secondary mt-4 text-xs">
                Open Full Entry
              </Link>
            </article>
          ))}

          {data.memories.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.memories.map((mem) => (
                <div key={mem.id} className="polaroid-frame">
                  {mem.photos[0] && (
                    <img
                      src={`/api/photos/${mem.photos[0].id}`}
                      alt={mem.title}
                      className="aspect-[4/3] w-full cursor-pointer rounded-sm object-cover"
                      onClick={() => setLightboxUrl(`/api/photos/${mem.photos[0].id}`)}
                    />
                  )}
                  <div className="mt-3 text-center">
                    <h4 className="font-serif text-xl font-semibold text-[#5a4033]">{mem.title}</h4>
                    <p className="font-hand text-lg text-[#8d6d5c]">{formatShortDate(mem.memoryDate)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <PhotoLightbox photoUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
    </div>
  );
}
