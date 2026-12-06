"use client";

import { ChevronDown } from "lucide-react";
import { useMemo } from "react";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AssessmentCard } from "@/features/assessment/assessment-card";
import type { AssessmentCardData } from "@/features/assessment/queries";
import { cn } from "@/lib/cn";
import { DEFAULT_RANGE, investment, SKILL_RANGES, type SkillRange, speed } from "@/lib/skills";
import { InvestmentChart } from "./investment-chart";
import type { SkillsData } from "./queries";
import { SpeedTable } from "./speed-table";
import { useSkillsRange } from "./use-skills-range";

const months = (range: SkillRange) => `${range} months`;

function RangeSelect({
  range,
  onChange,
}: {
  range: SkillRange;
  onChange: (range: SkillRange) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button aria-label={`Range: ${months(range)}`}>
          {months(range)}
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={String(range)}
          onValueChange={(value) => onChange(Number(value) as SkillRange)}
        >
          {SKILL_RANGES.map((option) => (
            <DropdownMenuRadioItem key={option} value={String(option)}>
              {months(option)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Panels({ data, range, today }: { data: SkillsData; range: SkillRange; today: string }) {
  const invested = useMemo(
    () => investment(data.rows, data.topics, range, today),
    [data, range, today],
  );
  const timed = useMemo(() => speed(data.rows, data.topics, range, today), [data, range, today]);
  if (!invested) {
    return (
      <Card className="p-4 text-14 text-gray-11">
        <p>No Attempts in this range.</p>
      </Card>
    );
  }
  return (
    <>
      <Card>
        <CardHeader title="Investment" />
        <div className="px-4 pb-4">
          <InvestmentChart key={range} investment={invested} />
        </div>
      </Card>
      <Card>
        <CardHeader title="Speed" />
        <div className="px-4 pb-4">
          {timed ? (
            <SpeedTable key={range} speed={timed} />
          ) : (
            <p className="text-14 text-gray-11">No timed solves in this range.</p>
          )}
        </div>
      </Card>
    </>
  );
}

/**
 * Investment and Speed over one range, remembered per browser; the Assessment card below them
 * for Assessment users (`assessment` null for everyone else).
 */
export function SkillsScreen({
  data,
  today,
  assessment,
}: {
  data: SkillsData;
  today: string;
  assessment: AssessmentCardData | null;
}) {
  const [range, setRange] = useSkillsRange();
  const hues = useMemo(
    () => new Map(data.topics.map((topic) => [topic.name, topic.hue])),
    [data.topics],
  );
  // The range lives in this browser only: until it is read, nothing shows rather than the default.
  return (
    <PageColumn>
      <PageHeader
        title="Skills"
        actions={
          <div className={cn(range === null && "invisible")}>
            <RangeSelect range={range ?? DEFAULT_RANGE} onChange={setRange} />
          </div>
        }
      />
      {range === null ? null : (
        <div className="flex animate-fade-in flex-col gap-4">
          <Panels data={data} range={range} today={today} />
          {assessment ? <AssessmentCard data={assessment} hues={hues} /> : null}
        </div>
      )}
    </PageColumn>
  );
}
