import { Link2, LogOut, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { toast } from "sonner";

interface HeaderProps {
  onCreateLink: () => void;
}

export function Header({ onCreateLink }: HeaderProps) {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
            <Link2 className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="text-lg font-semibold">Link Shortener</span>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={onCreateLink}>
            <Plus className="h-4 w-4" />
            New Link
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={async () => {
              try {
                const { error } = await authClient.signOut();
                if (error) {
                  throw error;
                }
              } catch {
                toast.error("Failed to sign out");
              }
            }}
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </header>
  );
}
