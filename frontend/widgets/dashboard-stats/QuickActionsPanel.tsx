import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface QuickActionLink {
  id: string;
  label: string;
  description: string;
  href: string;
}

export interface RoadmapActionItem {
  id: string;
  label: string;
  note: string;
}

interface QuickActionsPanelProps {
  title?: string;
  description?: string;
  actions: readonly QuickActionLink[];
  unavailableActions?: readonly RoadmapActionItem[];
}

export function QuickActionsPanel({
  title = "Quick Actions & Navigation",
  description = "Role-authorized operational shortcuts and section jumps.",
  actions,
  unavailableActions = [],
}: QuickActionsPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {actions.map((action) => (
            <Link
              key={action.id}
              href={action.href}
              className="group flex items-start justify-between gap-2 rounded-lg border border-border/90 bg-surface p-3.5 shadow-2xs transition-all hover:border-primary/50 hover:bg-muted/50 hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="min-w-0 space-y-0.5">
                <span className="block text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
                  {action.label}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {action.description}
                </span>
              </div>
              <ArrowRight
                className="mt-0.5 size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>

        {unavailableActions.length > 0 ? (
          <div className="rounded-lg border border-dashed border-brand-orange/40 bg-brand-orange/8 p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-brand-orange-text">
              <Clock className="size-3.5" aria-hidden="true" />
              <span>Unavailable in P3 (Backend / P4 Workflow Scope)</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {unavailableActions.map((item) => (
                <Badge
                  key={item.id}
                  variant="outline"
                  title={item.note}
                  className="h-auto max-w-full justify-start py-1 text-left text-xs font-normal whitespace-normal text-muted-foreground"
                >
                  {item.label} — {item.note}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

