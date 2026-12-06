"use client";

import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";
import {
  DEFAULT_RANGE,
  investment,
  RECENT_SOLVES,
  recentSpeed,
  SKILL_RANGES,
  type SkillRange,
  speed,
} from "@/lib/skills";
import { InvestmentChart } from "./investment-chart";
import type { SkillsData } from "./queries";
import { SpeedTable } from "./speed-table";
import { useSkillsRange } from "./use-skills-range";

const months = (range: SkillRange) => (range === "all" ? "All time" : `${range} months`);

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
        <Button size="sm" aria-label={`Range: ${months(range)}`}>
          {months(range)}
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={String(range)}
          onValueChange={(value) =>
            onChange(SKILL_RANGES.find((option) => String(option) === value) ?? range)
          }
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

function Body({ data, range, today }: { data: SkillsData; range: SkillRange; today: string }) {
  const invested = useMemo(
    () => investment(data.rows, data.topics, range, today),
    [data, range, today],
  );
  const groups = useMemo(
    () => [
      { label: months(range), speed: speed(data.rows, data.topics, range, today) },
      { label: `Last ${RECENT_SOLVES}`, speed: recentSpeed(data.rows, data.topics, RECENT_SOLVES) },
    ],
    [data, range, today],
  );
  // A phone has room for one group beside the Topic names: a switch picks it.
  const [phoneGroup, setPhoneGroup] = useState(0);
  if (!invested) return <p className="text-14 text-gray-11">No Attempts in this range.</p>;
  const topics = invested.lanes.map((lane) => lane.topic);
  return (
    <>
      {/* From lg the Speed columns sit right of the lanes and reuse their Topic names. */}
      <div className="flex gap-6">
        <div className="min-w-0 flex-1 lg:pt-12">
          <InvestmentChart key={range} investment={invested} />
        </div>
        <div className="hidden shrink-0 lg:block">
          <SpeedTable key={range} topics={topics} groups={groups} labels={false} />
        </div>
      </div>
      <div className="flex flex-col gap-2 pt-6 lg:hidden">
        <fieldset className="flex gap-1 self-end" aria-label="Speed">
          {groups.map((group, index) => (
            <Button
              key={group.label}
              size="sm"
              variant={index === phoneGroup ? "secondary" : "ghost"}
              aria-pressed={index === phoneGroup}
              onClick={() => setPhoneGroup(index)}
            >
              {group.label}
            </Button>
          ))}
        </fieldset>
        <SpeedTable key={range} topics={topics} groups={[groups[phoneGroup]]} labels />
      </div>
    </>
  );
}

/**
 * Investment (each Topic's share of weekly Attempts) beside Speed (median Solve time in the
 * range and over the latest solves), one row per Topic, over a range remembered per browser.
 */
export function InvestmentCard({ data, today }: { data: SkillsData; today: string }) {
  const [range, setRange] = useSkillsRange();
  // The range lives in this browser only: until it is read, nothing shows rather than the default.
  return (
    <Card>
      <CardHeader
        title="Investment & Solve Time"
        action={
          <div className={cn(range === null && "invisible")}>
            <RangeSelect range={range ?? DEFAULT_RANGE} onChange={setRange} />
          </div>
        }
      />
      <div className="px-4 pb-4">
        {range === null ? null : (
          <div className="animate-fade-in">
            <Body data={data} range={range} today={today} />
          </div>
        )}
      </div>
    </Card>
  );
}
