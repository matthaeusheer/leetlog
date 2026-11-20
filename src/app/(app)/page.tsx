import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { Stat } from "@/components/ui/stat";
import { DifficultyRing } from "@/features/dashboard/difficulty-ring";
import { DuePanel } from "@/features/dashboard/due-panel";
import { Heatmap } from "@/features/dashboard/heatmap";
import { loadDashboard } from "@/features/dashboard/queries";
import { Recent } from "@/features/dashboard/recent";
import { TopicCoverage } from "@/features/dashboard/topic-coverage";
import { activeDaysInYear, currentStreak, longestStreak } from "@/lib/stats";
import { requireUser } from "@/lib/supabase/server";
import { viewerToday } from "@/lib/timezone";

export default async function DashboardPage() {
  const { supabase } = await requireUser();
  const today = await viewerToday();
  const data = await loadDashboard(supabase, today);
  const activeDays = data.daily.map((entry) => entry.day);
  const year = Number(today.slice(0, 4));
  const streak = currentStreak(activeDays, today);
  const dueCount = data.due.length;

  return (
    <PageColumn>
      <PageHeader
        title="Dashboard"
        description={
          dueCount ? `${dueCount} item${dueCount === 1 ? "" : "s"} due today` : "Nothing due today"
        }
      />
      <div className="flex flex-col gap-4">
        <Card className="grid grid-cols-2 gap-6 p-4 lg:grid-cols-4">
          <Stat
            label="Current streak"
            value={`${streak} d`}
            hint={streak && !activeDays.includes(today) ? "Log today to keep it" : undefined}
          />
          <Stat label="Longest streak" value={`${longestStreak(activeDays)} d`} />
          <Stat label={`Active days ${year}`} value={activeDaysInYear(activeDays, year)} />
          <Stat label="Total attempts" value={data.totalAttempts} />
        </Card>

        <Card>
          <CardHeader title="Activity" />
          <div className="px-4 pb-4">
            <Heatmap daily={data.daily} today={today} />
          </div>
        </Card>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
          <Card className="xl:col-span-2">
            <CardHeader title="Solved by difficulty" />
            <div className="px-4 pb-4">
              <DifficultyRing solved={data.solved} />
            </div>
          </Card>
          <Card className="xl:col-span-3">
            <CardHeader title="Topic coverage" />
            <div className="px-4 pb-4">
              <TopicCoverage topics={data.topics} />
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader title="Due" />
            <div className="px-4 pb-4">
              <DuePanel items={data.due} patternBodies={data.patternBodies} today={today} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Recent" />
            <div className="px-4 pb-4">
              <Recent recent={data.recent} minutesByDifficulty={data.minutesByDifficulty} />
            </div>
          </Card>
        </div>
      </div>
    </PageColumn>
  );
}
