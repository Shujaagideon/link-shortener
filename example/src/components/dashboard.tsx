import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Link2 } from "lucide-react";
import { LinkTable } from "@/components/link-table";
import { ConfigPanel } from "@/components/config-panel";
import { Skeleton } from "@/components/ui/skeleton";

interface DashboardProps {
  onSelectLink: (code: string) => void;
}

export function Dashboard({ onSelectLink }: DashboardProps) {
  const links = useQuery(api.links.listMyLinks, {});

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Manage your short links and view analytics
        </p>
      </div>

      {links === undefined ? (
        <DashboardSkeleton />
      ) : links.length === 0 ? (
        <EmptyState />
      ) : (
        <LinkTable links={links} onSelectLink={onSelectLink} />
      )}

      <ConfigPanel />
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12">
      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted">
        <Link2 className="h-6 w-6 text-muted-foreground" />
      </div>
      <h3 className="mt-4 text-lg font-semibold">No links yet</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Create your first short link to get started.
      </p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}
