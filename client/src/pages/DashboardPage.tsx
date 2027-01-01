import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Camera,
  CheckCircle2,
  Circle,
  Feather,
  Loader2,
  Sparkles,
  Target,
} from 'lucide-react';
import { EmptyState, PhotoLightbox } from '../components/CommonUI';
import { BotanicalSprig, VintageDivider } from '../components/FloralDecor';
import { apiFetch, formatDeviceFullDate, formatShortDate, getTodayDateStr } from '../services/api';
import type { DailyEntry, Dream, ScrapbookMemory } from '../types';

interface DashboardData {
  today: string;
  greetingName: string;
  dailyPrompt: string;
  monthLabel: string;
  stats: {
    totalEntries: number;
    totalPhotos: number;
    totalMemories: number;
    pendingDreamsCount: number;
    completedDreamsCount: number;
    thisMonthEntries: number;
    thisMonthMemories: number;
  };
  recentEntries: DailyEntry[];
  recentMemories: ScrapbookMemory[];
  pendingDreams: Dream[];
  completedDreams: Dream[];
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [todayStr, setTodayStr] = useState<string>(() => getTodayDateStr());
  const [currentDateText, setCurrentDateText] = useState<string>(() =>
    formatDeviceFullDate(new Date())
  );
  const [lightbox, setLightbox] = useState<{
    url: string;
    title: string;
    caption: string;
    date: string;
  } | null>(null);

  useEffect(() => {
    const syncDate = () => {
      const now = new Date();
      setTodayStr(getTodayDateStr(now));
      setCurrentDateText(formatDeviceFullDate(now));
    };

    let midnightTimer: number;
    const scheduleMidnightUpdate = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1
      );
      midnightTimer = window.setTimeout(() => {
        syncDate();
        scheduleMidnightUpdate();
      }, Math.max(1000, nextMidnight.getTime() - now.getTime()));
    };

    scheduleMidnightUpdate();
    const intervalId = window.setInterval(syncDate, 60_000);
    window.addEventListener('visibilitychange', syncDate);
    window.addEventListener('focus', syncDate);

    return () => {
      window.clearTimeout(midnightTimer);
      window.clearInterval(intervalId);
      window.removeEventListener('visibilitychange', syncDate);
      window.removeEventListener('focus', syncDate);
    };
  }, []);

  useEffect(() => {
    apiFetch<DashboardData>(`/dashboard?date=${encodeURIComponent(todayStr)}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, [todayStr]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-[#765747]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Opening your journal...
      </div>
    );
  }

  if (error || !data) {
    return (
      <EmptyState
        icon={<BookOpen className="h-6 w-6" />}
        title="Could not load dashboard"
        description={error || 'Please try refreshing the page.'}
      />
    );
  }

  const currentYear = todayStr.slice(0, 4);
  const totalDreams = data.stats.pendingDreamsCount + data.stats.completedDreamsCount;
  const dreamProgress =
    totalDreams > 0 ? Math.round((data.stats.completedDreamsCount / totalDreams) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="vintage-card relative overflow-hidden p-7 sm:p-9">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p
              className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#8d6d5c] sm:text-xs"
              aria-label="Current date"
            >
              {currentDateText}
            </p>
            <h1 className="mt-1 font-serif text-4xl font-semibold text-[#5a4033] sm:text-5xl">
              Welcome back, {data.greetingName} <span className="text-[#765747]">♡</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#7a6457]">
              Take a quiet breath, pour a warm cup, and record the moments that make {currentYear} yours.
            </p>
          </div>
          <div className="flex flex-col items-start md:items-end">
            <BotanicalSprig className="h-8 w-36 opacity-85" />
            <Link to={`/diary?date=${todayStr}`} className="journal-btn-primary mt-3">
              <Feather className="h-4 w-4" />
              Write Today&apos;s Entry
            </Link>
          </div>
        </div>

        {/* Daily Writing Prompt */}
        <div className="mt-6 rounded-2xl border border-[#D8C8B8] bg-[#F2E9DC]/70 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[#765747]" />
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#8d6d5c]">
                Today&apos;s Writing Prompt
              </p>
              <p className="mt-1 font-serif text-xl italic text-[#463329]">
                &ldquo;{data.dailyPrompt}&rdquo;
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Four Shortcuts */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/diary"
          className="vintage-card-soft group flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-[#765747]/60"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2E9DC] text-[#765747]">
              <BookOpen className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-[#C7AE98] transition group-hover:translate-x-0.5 group-hover:text-[#765747]" />
          </div>
          <div className="mt-4">
            <h3 className="font-serif text-2xl font-semibold text-[#5a4033]">Daily Journal</h3>
            <p className="mt-0.5 text-xs text-[#7a6457]">
              {data.stats.totalEntries} {data.stats.totalEntries === 1 ? 'entry' : 'entries'} saved
            </p>
          </div>
        </Link>

        <Link
          to="/dreams"
          className="vintage-card-soft group flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-[#765747]/60"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2E9DC] text-[#765747]">
              <Target className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-[#C7AE98] transition group-hover:translate-x-0.5 group-hover:text-[#765747]" />
          </div>
          <div className="mt-4">
            <h3 className="font-serif text-2xl font-semibold text-[#5a4033]">My Dreams</h3>
            <p className="mt-0.5 text-xs text-[#7a6457]">
              {data.stats.completedDreamsCount}/{totalDreams} completed ({dreamProgress}%)
            </p>
          </div>
        </Link>

        <Link
          to="/scrapbook"
          className="vintage-card-soft group flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-[#765747]/60"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2E9DC] text-[#765747]">
              <Camera className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-[#C7AE98] transition group-hover:translate-x-0.5 group-hover:text-[#765747]" />
          </div>
          <div className="mt-4">
            <h3 className="font-serif text-2xl font-semibold text-[#5a4033]">Scrapbook</h3>
            <p className="mt-0.5 text-xs text-[#7a6457]">
              {data.stats.totalPhotos} {data.stats.totalPhotos === 1 ? 'photo' : 'photos'} · {data.stats.totalMemories} memories
            </p>
          </div>
        </Link>

        <Link
          to="/calendar"
          className="vintage-card-soft group flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-[#765747]/60"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2E9DC] text-[#765747]">
              <CalendarDays className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-[#C7AE98] transition group-hover:translate-x-0.5 group-hover:text-[#765747]" />
          </div>
          <div className="mt-4">
            <h3 className="font-serif text-2xl font-semibold text-[#5a4033]">Memory Calendar</h3>
            <p className="mt-0.5 text-xs text-[#7a6457]">
              {data.monthLabel}: {data.stats.thisMonthEntries} days recorded
            </p>
          </div>
        </Link>
      </section>

      {/* Monthly Activity Overview */}
      <section className="vintage-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#8d6d5c]">
              Monthly Overview
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#5a4033]">{data.monthLabel}</h2>
          </div>
          <Link to="/wrapped" className="text-xs font-medium text-[#765747] underline underline-offset-4">
            View 2027 Wrapped
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl bg-[#F2E9DC]/70 p-4 text-center">
            <p className="font-serif text-3xl font-semibold text-[#5a4033]">{data.stats.thisMonthEntries}</p>
            <p className="mt-1 text-xs text-[#7a6457]">Diary Days</p>
          </div>
          <div className="rounded-xl bg-[#F2E9DC]/70 p-4 text-center">
            <p className="font-serif text-3xl font-semibold text-[#5a4033]">{data.stats.thisMonthMemories}</p>
            <p className="mt-1 text-xs text-[#7a6457]">New Memories</p>
          </div>
          <div className="rounded-xl bg-[#F2E9DC]/70 p-4 text-center">
            <p className="font-serif text-3xl font-semibold text-[#5a4033]">{data.stats.pendingDreamsCount}</p>
            <p className="mt-1 text-xs text-[#7a6457]">Pending Dreams</p>
          </div>
          <div className="rounded-xl bg-[#F2E9DC]/70 p-4 text-center">
            <p className="font-serif text-3xl font-semibold text-[#5a4033]">{data.stats.completedDreamsCount}</p>
            <p className="mt-1 text-xs text-[#7a6457]">Completed Dreams</p>
          </div>
        </div>
      </section>

      <VintageDivider label="recent pages" />

      {/* Recent Diary Entries + Dreams */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="vintage-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-2xl font-semibold text-[#5a4033]">Recent Diary Entries</h2>
            <Link to="/archive" className="text-xs font-medium text-[#765747] hover:underline">
              View all
            </Link>
          </div>
          {data.recentEntries.length === 0 ? (
            <EmptyState
              icon={<Feather className="h-5 w-5" />}
              title="Your journal awaits its first page"
              description="Write about your day, wellness, adventures, or a tiny discovery to see it appear here."
              action={
                <Link to={`/diary?date=${todayStr}`} className="journal-btn-secondary">
                  Start Writing
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {data.recentEntries.map((entry) => {
                const snippet =
                  entry.lifeJournal?.dearDiary?.trim() ||
                  entry.lifeJournal?.happyMoments?.trim() ||
                  entry.adventure?.destination?.trim() ||
                  entry.learning?.title?.trim() ||
                  'Recorded entry';
                return (
                  <Link
                    key={entry.id}
                    to={`/diary?date=${entry.entryDate}`}
                    className="block rounded-xl border border-[#D8C8B8]/80 bg-[#FFFDF9] p-4 transition hover:border-[#765747]/50 hover:bg-[#F2E9DC]/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif text-xl font-semibold text-[#5a4033]">
                        {formatShortDate(entry.entryDate)}
                      </span>
                      <div className="flex gap-1.5 text-[11px] text-[#765747]">
                        {entry.wellness?.exercised && (
                          <span className="rounded-full bg-[#F2E9DC] px-2 py-0.5">Wellness</span>
                        )}
                        {entry.adventure?.wentOutside && (
                          <span className="rounded-full bg-[#F2E9DC] px-2 py-0.5">Outing</span>
                        )}
                        {entry.learning?.learnedNew && (
                          <span className="rounded-full bg-[#F2E9DC] px-2 py-0.5">Learned</span>
                        )}
                      </div>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-sm text-[#7a6457]">{snippet}</p>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="vintage-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-2xl font-semibold text-[#5a4033]">2027 Dreams Snapshot</h2>
            <Link to="/dreams" className="text-xs font-medium text-[#765747] hover:underline">
              Manage dreams
            </Link>
          </div>
          {data.pendingDreams.length === 0 && data.completedDreams.length === 0 ? (
            <EmptyState
              icon={<Target className="h-5 w-5" />}
              title="No dreams added yet"
              description="Add your hopes, goals, and adventures for 2027 to track them here."
              action={
                <Link to="/dreams" className="journal-btn-secondary">
                  Add First Dream
                </Link>
              }
            />
          ) : (
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-[#8d6d5c]">
                  Pending ({data.stats.pendingDreamsCount})
                </p>
                {data.pendingDreams.length === 0 ? (
                  <p className="text-xs italic text-[#7a6457]">All dreams are completed!</p>
                ) : (
                  <ul className="space-y-2">
                    {data.pendingDreams.slice(0, 4).map((d) => (
                      <li
                        key={d.id}
                        className="flex items-center gap-2.5 rounded-xl bg-[#F2E9DC]/55 px-3.5 py-2.5 text-sm text-[#463329]"
                      >
                        <Circle className="h-4 w-4 shrink-0 text-[#8d6d5c]" />
                        <span className="flex-1 truncate">{d.title}</span>
                        <span className="rounded-full bg-[#FFFDF9] px-2 py-0.5 text-[11px] text-[#765747]">
                          {d.category}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {data.completedDreams.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wider text-[#8d6d5c]">
                    Recently Completed ({data.stats.completedDreamsCount})
                  </p>
                  <ul className="space-y-2">
                    {data.completedDreams.slice(0, 3).map((d) => (
                      <li
                        key={d.id}
                        className="flex items-center gap-2.5 rounded-xl bg-[#f4f8f3] px-3.5 py-2 text-sm text-[#3c623b]"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span className="flex-1 truncate line-through decoration-[#9ab099]">
                          {d.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Recently Added Photographs */}
      <section className="vintage-card p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold text-[#5a4033]">Recently Added Photographs</h2>
          <Link to="/scrapbook" className="text-xs font-medium text-[#765747] hover:underline">
            Open Scrapbook
          </Link>
        </div>
        {data.recentMemories.length === 0 ? (
          <EmptyState
            icon={<Camera className="h-5 w-5" />}
            title="Your scrapbook is ready"
            description="Upload favorite photographs into vintage Polaroid frames and organize them into albums."
            action={
              <Link to="/scrapbook" className="journal-btn-secondary">
                Add Photographs
              </Link>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">
            {data.recentMemories.map((mem, idx) => {
              const firstPhoto = mem.photos[0];
              const tilt = idx % 2 === 0 ? '-1deg' : '1deg';
              return (
                <div
                  key={mem.id}
                  className="polaroid-frame cursor-pointer"
                  style={{ transform: `rotate(${tilt})` }}
                  onClick={() =>
                    firstPhoto &&
                    setLightbox({
                      url: `/api/photos/${firstPhoto.id}`,
                      title: mem.title,
                      caption: mem.caption,
                      date: formatShortDate(mem.memoryDate),
                    })
                  }
                >
                  <div className="aspect-[4/3] overflow-hidden rounded-sm bg-[#F2E9DC]">
                    {firstPhoto ? (
                      <img
                        src={`/api/photos/${firstPhoto.id}`}
                        alt={mem.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[#C7AE98]">
                        <Camera className="h-8 w-8" />
                      </div>
                    )}
                  </div>
                  <div className="mt-3 text-center">
                    <p className="font-serif text-lg font-semibold text-[#5a4033]">{mem.title}</p>
                    <p className="font-hand text-lg text-[#8d6d5c]">{formatShortDate(mem.memoryDate)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <PhotoLightbox
        photoUrl={lightbox?.url || null}
        title={lightbox?.title}
        caption={lightbox?.caption}
        date={lightbox?.date}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}
