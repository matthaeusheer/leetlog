import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { CheerCat } from "@/features/dashboard/cheer-cat";
import { DuePanel } from "@/features/dashboard/due-panel";
import { GetStartedBanner } from "@/features/dashboard/get-started-banner";
import { Heatmap } from "@/features/dashboard/heatmap";
import { ProgressCard } from "@/features/dashboard/progress-card";
import { type DashboardData, loadDashboard } from "@/features/dashboard/queries";
import { Recent } from "@/features/dashboard/recent";
import { SolveTimeChart } from "@/features/dashboard/solve-time-chart";
import { TopicCoverage } from "@/features/dashboard/topic-coverage";
import { ImportAnnotation } from "@/features/import/import-annotation";
import { InvestmentCard } from "@/features/investment/investment-card";
import { loadSkills, type SkillsData } from "@/features/investment/queries";
import { annotationToShow, readAnnotations, readLastImports } from "@/lib/annotations";
import { showGetStartedBanner } from "@/lib/spotlight";
import { activeDaysInYear, currentStreak, longestStreak } from "@/lib/stats";
import { requireUser } from "@/lib/supabase/server";
import { viewerToday } from "@/lib/timezone";

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

export default async function DashboardPage() {
  const { supabase, user, kind } = await requireUser();
  const demo = kind === "demo";
  const today = await viewerToday();
  const [data, skills, { data: profile }] = await Promise.all([
    loadDashboard(supabase, today),
    loadSkills(supabase, today),
    supabase
      .from("profiles")
      .select("annotations, last_imports")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  const annotation = annotationToShow({
    problemCount: data.problemCount,
    imported: Object.keys(readLastImports(profile?.last_imports)).length > 0,
    annotations: readAnnotations(profile?.annotations),
    today,
    demo,
  });

  return (
    <PageColumn>
      <PageHeader
        title="Dashboard"
        actions={
          // Out of the header's flow: the cat sits on the Redo card's top edge, not over it.
          <div className="relative hidden h-8 w-col-md sm:block">
            <CheerCat className="absolute -top-4 right-4 z-10 h-mascot w-auto" />
          </div>
        }
      />
      <div className="flex flex-col gap-4">
        {showGetStartedBanner({ problemCount: data.problemCount, demo }) ? (
          <GetStartedBanner />
        ) : null}
        <Panels data={data} skills={skills} today={today} demo={demo} />
      </div>
      {annotation === "import" ? <ImportAnnotation /> : null}
    </PageColumn>
  );
}

function Panels({
  data,
  skills,
  today,
  demo,
}: {
  data: DashboardData;
  skills: SkillsData;
  today: string;
  demo: boolean;
}) {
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
      <Card className="flex max-h-panel flex-col xl:col-span-9 xl:max-h-none">
        <CardHeader title="Redo" />
        {/* Scrolls when longer than fits; from xl the Progress card sets the row's height. */}
        <div className="relative min-h-0 flex-1">
          <div className="h-full overflow-y-auto px-4 pb-2 xl:absolute xl:inset-0">
            <DuePanel items={data.due} today={today} />
          </div>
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
      {data.problemCount ? (
        <div className="xl:col-span-20">
          <InvestmentCard data={skills} today={today} />
        </div>
      ) : null}
    </div>
  );
}
