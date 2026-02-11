import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import {
  Copy,
  ExternalLink,
  Eye,
  Lock,
  MoreHorizontal,
  Ban,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

interface LinkTableProps {
  links: LinkData[];
  onSelectLink: (code: string) => void;
}

export function LinkTable({ links, onSelectLink }: LinkTableProps) {
  const revokeLink = useMutation(api.links.revokeLink);
  const deleteLink = useMutation(api.links.deleteLink);

  const convexSiteUrl = import.meta.env.VITE_CONVEX_URL?.replace(
    ".cloud",
    ".site",
  );

  const getStatus = (link: LinkData) => {
    if (!link.isActive) return "revoked";
    if (link.expiresAt && link.expiresAt < Date.now()) return "expired";
    return "active";
  };

  const copyUrl = (code: string) => {
    const url = `${convexSiteUrl}/r/${code}`;
    navigator.clipboard.writeText(url);
    toast.success("Copied to clipboard");
  };

  const handleRevoke = async (code: string) => {
    try {
      await revokeLink({ code });
      toast.success("Link revoked");
    } catch {
      toast.error("Failed to revoke link");
    }
  };

  const handleDelete = async (code: string) => {
    try {
      await deleteLink({ code });
      toast.success("Link deleted");
    } catch {
      toast.error("Failed to delete link");
    }
  };

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Short Code</TableHead>
            <TableHead>Destination</TableHead>
            <TableHead className="text-right">Clicks</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-[50px]" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {links.map((link) => {
            const status = getStatus(link);
            return (
              <TableRow key={link._id}>
                <TableCell>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onSelectLink(link.code)}
                      className="font-mono text-sm font-medium hover:underline"
                    >
                      /{link.code}
                    </button>
                    {link.hasPassword && (
                      <Lock className="h-3 w-3 text-muted-foreground" />
                    )}
                  </div>
                  {link.metadata?.title && (
                    <p className="text-xs text-muted-foreground">
                      {link.metadata.title}
                    </p>
                  )}
                </TableCell>
                <TableCell className="max-w-[300px] truncate">
                  <a
                    href={link.destinationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-muted-foreground hover:text-foreground"
                  >
                    {link.destinationUrl}
                  </a>
                </TableCell>
                <TableCell className="text-right font-mono text-sm">
                  {link.clickCount}
                </TableCell>
                <TableCell>
                  <StatusBadge status={status} />
                  {status === "active" && link.expiresAt && (
                    <span className="ml-1.5 text-xs text-muted-foreground">
                      Expires{" "}
                      {new Date(link.expiresAt).toLocaleDateString()}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => onSelectLink(link.code)}
                      >
                        <Eye className="h-4 w-4" />
                        View Details
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => copyUrl(link.code)}>
                        <Copy className="h-4 w-4" />
                        Copy URL
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() =>
                          window.open(
                            `${convexSiteUrl}/r/${link.code}`,
                            "_blank",
                          )
                        }
                      >
                        <ExternalLink className="h-4 w-4" />
                        Test Redirect
                      </DropdownMenuItem>
                      {link.isActive && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => handleRevoke(link.code)}
                            className="text-destructive focus:text-destructive"
                          >
                            <Ban className="h-4 w-4" />
                            Revoke
                          </DropdownMenuItem>
                        </>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => handleDelete(link.code)}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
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
