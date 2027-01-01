import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Loader2, Sparkles } from 'lucide-react';
import { EmptyState, PageHeader } from '../components/CommonUI';
import { BotanicalSprig } from '../components/FloralDecor';
import { apiFetch } from '../services/api';

interface WrappedData {
  year: number;
  hasData: boolean;
  totals: {
    totalDiaryEntries: number;
    totalRecordedDays: number;
    exerciseRecords: number;
    totalExerciseMinutes: number;
    outdoorAdventures: number;
    learningRecords: number;
    dreamsCompleted: number;
    dreamsPending: number;
    totalDreams: number;
    totalPhotographs: number;
    totalScrapbookMemories: number;
    totalWordsWritten: number;
  };
  monthlyActivity: Array<{
    month: number;
    name: string;
    fullName: string;
    entries: number;
    exercises: number;
    adventures: number;
    learnings: number;
    memories: number;
    photos: number;
  }>;
  learningByCategory: Array<{ category: string; count: number }>;
}

const CHART_COLORS = ['#765747', '#C7AE98', '#8d6d5c', '#b5937b', '#5a4033', '#D8C8B8'];

export function WrappedPage() {
  const [year, setYear] = useState(2027);
  const [data, setData] = useState<WrappedData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    apiFetch<WrappedData>(`/stats/wrapped?year=${year}`)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load wrapped stats.'))
      .finally(() => setLoading(false));
  }, [year]);

  return (
    <div>
      <PageHeader
        eyebrow="Annual Reflection"
        title={`My ${year} Wrapped`}
        subtitle="A genuine summary computed strictly from your recorded diary, dreams, and scrapbook."
        action={
          <input
            type="number"
            min={2020}
            max={2100}
            value={year}
            onChange={(e) => setYear(Number(e.target.value) || 2027)}
            className="journal-input w-28 py-2 text-sm font-medium"
            aria-label="Wrapped year"
          />
        }
      />

      {loading ? (
        <div className="flex items-center justify-center py-20 text-[#765747]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Gathering your {year} story...
        </div>
      ) : error || !data ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="Could not load Wrapped summary"
          description={error || 'Please try again later.'}
        />
      ) : !data.hasData ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title={`Your ${year} story is just beginning`}
          description={`There are no diary entries, dreams, or photographs recorded for ${year} yet. Once you start writing, your real statistics and charts will blossom here automatically.`}
        />
      ) : (
        <div className="space-y-6">
          {/* Hero Summary Banner */}
          <section className="vintage-card p-7 text-center sm:p-9">
            <p className="font-hand text-2xl text-[#8d6d5c]">a year in quiet pages</p>
            <h2 className="mt-1 font-serif text-4xl font-semibold text-[#5a4033]">
              {data.totals.totalRecordedDays} Days Remembered in {year}
            </h2>
            <p className="mt-2 text-sm text-[#7a6457]">
              {data.totals.totalWordsWritten.toLocaleString()} words written in your &ldquo;Dear Diary...&rdquo; letters.
            </p>
            <BotanicalSprig className="mx-auto mt-4 h-7 w-32 opacity-80" />
          </section>

          {/* Stat Grid */}
          <section className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            {[
              { label: 'Diary Entries', value: data.totals.totalDiaryEntries },
              { label: 'Exercise Days', value: data.totals.exerciseRecords },
              { label: 'Outdoor Adventures', value: data.totals.outdoorAdventures },
              { label: 'Learning Records', value: data.totals.learningRecords },
              { label: 'Dreams Completed', value: data.totals.dreamsCompleted },
              { label: 'Dreams Pending', value: data.totals.dreamsPending },
              { label: 'Total Photographs', value: data.totals.totalPhotographs },
              { label: 'Scrapbook Memories', value: data.totals.totalScrapbookMemories },
              {
                label: 'Exercise Hours',
                value: (data.totals.totalExerciseMinutes / 60).toFixed(1),
              },
              { label: 'Recorded Days', value: data.totals.totalRecordedDays },
            ].map((item) => (
              <div key={item.label} className="vintage-card-soft p-5 text-center">
                <p className="font-serif text-4xl font-semibold text-[#5a4033]">{item.value}</p>
                <p className="mt-1 text-xs text-[#7a6457]">{item.label}</p>
              </div>
            ))}
          </section>

          {/* Monthly Activity Bar Chart */}
          <section className="vintage-card p-6">
            <h3 className="mb-4 font-serif text-2xl font-semibold text-[#5a4033]">
              Monthly Activity in {year}
            </h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlyActivity} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D8C8B8" />
                  <XAxis dataKey="name" tick={{ fill: '#765747', fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#765747', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFDF9',
                      border: '1px solid #C7AE98',
                      borderRadius: '12px',
                      color: '#463329',
                    }}
                  />
                  <Legend />
                  <Bar dataKey="entries" name="Diary Entries" fill="#765747" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="memories" name="Scrapbook Memories" fill="#C7AE98" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="exercises" name="Exercise Days" fill="#8d6d5c" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Dreams & Discoveries Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="vintage-card p-6">
              <h3 className="mb-4 font-serif text-2xl font-semibold text-[#5a4033]">
                Dreams Breakdown
              </h3>
              {data.totals.totalDreams === 0 ? (
                <p className="py-10 text-center text-sm italic text-[#7a6457]">
                  No dreams recorded for {year}.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Completed', value: data.totals.dreamsCompleted },
                          { name: 'Pending', value: data.totals.dreamsPending },
                        ]}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label
                      >
                        <Cell fill="#765747" />
                        <Cell fill="#D8C8B8" />
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="vintage-card p-6">
              <h3 className="mb-4 font-serif text-2xl font-semibold text-[#5a4033]">
                Discoveries by Category
              </h3>
              {data.learningByCategory.length === 0 ? (
                <p className="py-10 text-center text-sm italic text-[#7a6457]">
                  No learning discoveries recorded for {year}.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.learningByCategory}
                        dataKey="count"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label
                      >
                        {data.learningByCategory.map((item, idx) => (
                          <Cell key={item.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
