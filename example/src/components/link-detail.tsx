import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import {
  ArrowLeft,
  Ban,
  Copy,
  ExternalLink,
  Pencil,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

type LinkData = {
  _id: string;
  _creationTime: number;
  code: string;
  destinationUrl: string;
  createdBy: string;
  isActive: boolean;
  redirectType: number;
  expiresAt?: number;
  hasPassword: boolean;
  utmConfig?: string;
  clickCount: number;
  metadata?: { title?: string; tags?: string[] };
};

interface LinkDetailProps {
  code: string;
  onBack: () => void;
}

export function LinkDetail({ code, onBack }: LinkDetailProps) {
  const link = useQuery(api.links.getLink, { code }) as
    | LinkData
    | null
    | undefined;
  const stats = useQuery(api.links.getLinkStats, { code });
  const clicksOverTime = useQuery(api.links.getClicksOverTime, {
    code,
    granularity: "day",
  });
  const topReferrers = useQuery(api.links.getTopReferrers, {
    code,
    limit: 10,
  });
  const geoBreakdown = useQuery(api.links.getGeoBreakdown, { code });

  const updateLink = useMutation(api.links.updateLink);
  const revokeLink = useMutation(api.links.revokeLink);
  const deleteLink = useMutation(api.links.deleteLink);

  const [editing, setEditing] = useState(false);
  const [editUrl, setEditUrl] = useState("");

  if (link === undefined) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
        <div className="grid grid-cols-4 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      </div>
    );
  }

  if (link === null) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="mr-1 h-4 w-4" />
          Back
        </Button>
        <p className="text-muted-foreground">Link not found.</p>
      </div>
    );
  }

  const convexSiteUrl = import.meta.env.VITE_CONVEX_URL?.replace(
    ".cloud",
    ".site",
  );
  const shortUrl = `${convexSiteUrl}/r/${code}`;

  const getStatus = () => {
    if (!link.isActive) return "revoked";
    if (link.expiresAt && link.expiresAt < Date.now()) return "expired";
    return "active";
  };

  const status = getStatus();

  const handleSaveUrl = async () => {
    try {
      await updateLink({ code, destinationUrl: editUrl });
      setEditing(false);
      toast.success("Destination updated");
    } catch {
      toast.error("Failed to update destination");
    }
  };

  const handleRevoke = async () => {
    try {
      await revokeLink({ code });
      toast.success("Link revoked");
    } catch {
      toast.error("Failed to revoke link");
    }
  };

  const handleDelete = async () => {
    try {
      await deleteLink({ code });
      toast.success("Link deleted");
      onBack();
    } catch {
      toast.error("Failed to delete link");
    }
  };

  const copyUrl = () => {
    navigator.clipboard.writeText(shortUrl);
    toast.success("Copied to clipboard");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                /{code}
              </h1>
              <StatusBadge status={status} />
            </div>
            {link.metadata?.title && (
              <p className="text-sm text-muted-foreground">
                {link.metadata.title}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {link.isActive && (
            <Button variant="outline" size="sm" onClick={handleRevoke}>
              <Ban className="h-4 w-4" />
              Revoke
            </Button>
          )}
          <Button variant="destructive" size="sm" onClick={handleDelete}>
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>

      {/* Short URL Card */}
      <Card>
        <CardContent className="flex items-center justify-between p-4">
          <code className="text-sm">{shortUrl}</code>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={copyUrl}>
              <Copy className="h-4 w-4" />
              Copy
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(shortUrl, "_blank")}
            >
              <ExternalLink className="h-4 w-4" />
              Test
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Link Properties */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Link Properties</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-[140px_1fr] gap-y-3 text-sm">
            <span className="text-muted-foreground">Destination</span>
            <div>
              {editing ? (
                <div className="flex items-center gap-2">
                  <Input
                    type="url"
                    value={editUrl}
                    onChange={(e) => setEditUrl(e.target.value)}
                    className="h-8"
                  />
                  <Button size="sm" onClick={handleSaveUrl}>
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditing(false)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <a
                    href={link.destinationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all text-foreground hover:underline"
                  >
                    {link.destinationUrl}
                  </a>
                  {link.isActive && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => {
                        setEditUrl(link.destinationUrl);
                        setEditing(true);
                      }}
                    >
                      <Pencil className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              )}
            </div>

            <span className="text-muted-foreground">Redirect Type</span>
            <span>
              {link.redirectType}{" "}
              {link.redirectType === 301 ? "Permanent" : "Temporary"}
            </span>

            <span className="text-muted-foreground">Password</span>
            <span>{link.hasPassword ? "Yes" : "No"}</span>

            <span className="text-muted-foreground">UTM Handling</span>
            <span className="capitalize">
              {link.utmConfig ?? "passthrough"}
            </span>

            <span className="text-muted-foreground">Created</span>
            <span>{new Date(link._creationTime).toLocaleString()}</span>

            {link.expiresAt && (
              <>
                <span className="text-muted-foreground">Expires</span>
                <span>{new Date(link.expiresAt).toLocaleString()}</span>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Stat Cards */}
      {stats && (
        <div className="grid grid-cols-4 gap-4">
          <StatCard label="Total Clicks" value={stats.totalClicks} />
          <StatCard label="Unique Visitors" value={stats.uniqueVisitors} />
          <StatCard
            label="Top Referrer"
            value={stats.topReferrer ?? "N/A"}
          />
          <StatCard
            label="Top Country"
            value={stats.topCountry ?? "N/A"}
          />
        </div>
      )}

      <Separator />

      {/* Analytics Tabs */}
      <Tabs defaultValue="clicks">
        <TabsList>
          <TabsTrigger value="clicks">Clicks Over Time</TabsTrigger>
          <TabsTrigger value="referrers">Top Referrers</TabsTrigger>
          <TabsTrigger value="geo">Geography</TabsTrigger>
        </TabsList>

        <TabsContent value="clicks">
          <ClicksOverTimeTable data={clicksOverTime} />
        </TabsContent>

        <TabsContent value="referrers">
          <ReferrersTable data={topReferrers} />
        </TabsContent>

        <TabsContent value="geo">
          <GeoTable data={geoBreakdown} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="p-4 text-center">
        <p className="text-2xl font-semibold">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: "active" | "revoked" | "expired" }) {
  switch (status) {
    case "active":
      return (
        <Badge
          variant="secondary"
          className="bg-emerald-50 text-emerald-700 border-emerald-200"
        >
          Active
        </Badge>
      );
    case "revoked":
      return (
        <Badge
          variant="secondary"
          className="bg-zinc-100 text-zinc-600 border-zinc-200"
        >
          Revoked
        </Badge>
      );
    case "expired":
      return (
        <Badge
          variant="secondary"
          className="bg-red-50 text-red-700 border-red-200"
        >
          Expired
        </Badge>
      );
  }
}

function ClicksOverTimeTable({
  data,
}: {
  data: { timestamp: number; count: number }[] | undefined;
}) {
  if (!data) return <Skeleton className="h-32 w-full" />;

  const filtered = data.filter((d) => d.count > 0);
  if (filtered.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No clicks in this period.
      </p>
    );
  }

  const maxCount = Math.max(...data.map((d) => d.count));

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead className="w-[80px] text-right">Clicks</TableHead>
            <TableHead>Distribution</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.map((d) => {
            const barWidth = maxCount > 0 ? (d.count / maxCount) * 100 : 0;
            return (
              <TableRow key={d.timestamp}>
                <TableCell className="text-sm">
                  {new Date(d.timestamp).toLocaleDateString()}
                </TableCell>
                <TableCell className="text-right font-mono text-sm">
                  {d.count}
                </TableCell>
                <TableCell>
                  <div
                    className="h-4 rounded-sm bg-primary"
                    style={{
                      width: `${barWidth}%`,
                      minWidth: d.count > 0 ? "4px" : "0",
                    }}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function ReferrersTable({
  data,
}: {
  data: { referrer: string; count: number }[] | undefined;
}) {
  if (!data) return <Skeleton className="h-32 w-full" />;

  if (data.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No referrer data yet.
      </p>
    );
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Referrer</TableHead>
            <TableHead className="w-[80px] text-right">Clicks</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((r) => (
            <TableRow key={r.referrer}>
              <TableCell className="text-sm">{r.referrer}</TableCell>
              <TableCell className="text-right font-mono text-sm">
                {r.count}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function GeoTable({
  data,
}: {
  data: { country: string; count: number }[] | undefined;
}) {
  if (!data) return <Skeleton className="h-32 w-full" />;

  if (data.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No geographic data yet.
      </p>
    );
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Country</TableHead>
            <TableHead className="w-[80px] text-right">Clicks</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((g) => (
            <TableRow key={g.country}>
              <TableCell className="text-sm">{g.country}</TableCell>
              <TableCell className="text-right font-mono text-sm">
                {g.count}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
