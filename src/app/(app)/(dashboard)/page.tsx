import { NavHint } from "@/components/shell/first-run-hint";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { CheerCat } from "@/features/dashboard/cheer-cat";
import { DuePanel } from "@/features/dashboard/due-panel";
import { isFirstRun } from "@/features/dashboard/first-run";
import { Heatmap } from "@/features/dashboard/heatmap";
import { ProgressCard } from "@/features/dashboard/progress-card";
import { type DashboardData, loadDashboard } from "@/features/dashboard/queries";
import { Recent } from "@/features/dashboard/recent";
import { SolveTimeChart } from "@/features/dashboard/solve-time-chart";
import { TopicCoverage } from "@/features/dashboard/topic-coverage";
import { Welcome } from "@/features/dashboard/welcome";
import { showFirstRunHint } from "@/lib/first-run-hint";
import { activeDaysInYear, currentStreak, longestStreak } from "@/lib/stats";
import { requireUser } from "@/lib/supabase/server";
import { viewerToday } from "@/lib/timezone";

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

export default async function DashboardPage() {
  const { supabase, kind } = await requireUser();
  const demo = kind === "demo";
  const today = await viewerToday();
  const data = await loadDashboard(supabase, today);

  return (
    <PageColumn>
      {showFirstRunHint({ problemCount: data.problemCount, demo }) ? <NavHint /> : null}
      <PageHeader
        title="Dashboard"
        actions={
          // Out of the header's flow: the cat sits on the Redo card's top edge, not over it.
          <div className="relative hidden h-8 w-col-md sm:block">
            <CheerCat className="absolute -top-4 right-4 z-10 h-mascot w-auto" />
          </div>
        }
      />
      {isFirstRun({ problemCount: data.problemCount, totalAttempts: data.totalAttempts }) ? (
        <Welcome />
      ) : (
        <Panels data={data} today={today} demo={demo} />
      )}
    </PageColumn>
  );
}

function Panels({ data, today, demo }: { data: DashboardData; today: string; demo: boolean }) {
  const activeDays = data.daily.map((entry) => entry.day);
  const year = today.slice(0, 4);
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-20">
      <Card className="p-4 sm:p-6 xl:col-span-11">
        <ProgressCard
          solved={data.solved}
          goal={data.goal}
          canChangeGoal={!demo}
          stats={[
            { label: "Streak", value: days(currentStreak(activeDays, today)) },
            { label: "Best streak", value: days(longestStreak(activeDays)) },
            {
              label: `Active days ${year}`,
              value: String(activeDaysInYear(activeDays, Number(year))),
            },
            { label: "Attempts", value: String(data.totalAttempts) },
          ]}
        />
      </Card>
      <Card className="xl:col-span-9">
        <CardHeader title="Redo" />
        <div className="px-4 pb-2">
          <DuePanel items={data.due} today={today} />
        </div>
      </Card>
      <Card className="p-4 xl:col-span-20">
        <Heatmap daily={data.daily} today={today} />
      </Card>
      <Card className="xl:col-span-11">
        <CardHeader title="Topics" />
        <div className="px-4 pb-4">
          <TopicCoverage topics={data.topics} />
        </div>
      </Card>
      <Card className="flex flex-col xl:col-span-9">
        <CardHeader title="Recent" />
        {/* From xl the box is as tall as Topics: Recent two thirds, the chart one third. */}
        <div className="flex flex-1 flex-col px-4 pb-4">
          <div className="xl:flex-2">
            <Recent recent={data.recent} />
          </div>
          {data.solveTimes ? (
            <div className="pt-6 xl:flex-1">
              <SolveTimeChart trend={data.solveTimes} />
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
