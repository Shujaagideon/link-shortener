import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

interface CreateLinkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (code: string) => void;
}

export function CreateLinkDialog({
  open,
  onOpenChange,
  onCreated,
}: CreateLinkDialogProps) {
  const createLink = useMutation(api.links.createLink);

  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [useCustomCode, setUseCustomCode] = useState(false);
  const [customCode, setCustomCode] = useState("");
  const [redirectType, setRedirectType] = useState<string>("302");
  const [utmConfig, setUtmConfig] = useState<
    "capture" | "strip" | "passthrough"
  >("passthrough");
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState("");
  const [useExpiration, setUseExpiration] = useState(false);
  const [expirationHours, setExpirationHours] = useState("24");
  const [loading, setLoading] = useState(false);

  const resetForm = () => {
    setUrl("");
    setTitle("");
    setUseCustomCode(false);
    setCustomCode("");
    setRedirectType("302");
    setUtmConfig("passthrough");
    setUsePassword(false);
    setPassword("");
    setUseExpiration(false);
    setExpirationHours("24");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const result = await createLink({
        destinationUrl: url,
        code: useCustomCode && customCode ? customCode : undefined,
        redirectType: Number(redirectType) as 301 | 302,
        password: usePassword && password ? password : undefined,
        expiresAt: useExpiration
          ? Date.now() + Number(expirationHours) * 60 * 60 * 1000
          : undefined,
        utmConfig,
        metadata: title ? { title } : undefined,
      });

      toast.success(`Link created: /${result.code}`);
      resetForm();
      onOpenChange(false);
      onCreated(result.code);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create link");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create Short Link</DialogTitle>
          <DialogDescription>
            Shorten a URL with optional customization.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="dest-url">Destination URL</Label>
            <Input
              id="dest-url"
              type="url"
              placeholder="https://example.com/your-long-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="title">Title (optional)</Label>
            <Input
              id="title"
              placeholder="My awesome link"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="custom-code-toggle">Custom short code</Label>
            <Switch
              id="custom-code-toggle"
              checked={useCustomCode}
              onCheckedChange={setUseCustomCode}
            />
          </div>
          {useCustomCode && (
            <div className="space-y-2">
              <Input
                placeholder="my-custom-code"
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Alphanumeric, hyphens, and underscores. Max 128 chars.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label>Redirect Type</Label>
            <Select value={redirectType} onValueChange={setRedirectType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="302">302 Temporary (recommended)</SelectItem>
                <SelectItem value="301">
                  301 Permanent (cached by browsers)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>UTM Parameter Handling</Label>
            <Select
              value={utmConfig}
              onValueChange={(value) =>
                setUtmConfig(value as "capture" | "strip" | "passthrough")
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="passthrough">
                  Passthrough (forward UTM params)
                </SelectItem>
                <SelectItem value="capture">
                  Capture (store in analytics)
                </SelectItem>
                <SelectItem value="strip">Strip (remove UTM params)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="password-toggle">Password protect</Label>
            <Switch
              id="password-toggle"
              checked={usePassword}
              onCheckedChange={setUsePassword}
            />
          </div>
          {usePassword && (
            <Input
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}

          <div className="flex items-center justify-between">
            <Label htmlFor="expiration-toggle">Set expiration</Label>
            <Switch
              id="expiration-toggle"
              checked={useExpiration}
              onCheckedChange={setUseExpiration}
            />
          </div>
          {useExpiration && (
            <div className="space-y-2">
              <Label htmlFor="exp-hours">Expires in (hours)</Label>
              <Input
                id="exp-hours"
                type="number"
                min={1}
                value={expirationHours}
                onChange={(e) => setExpirationHours(e.target.value)}
              />
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !url}>
              {loading ? "Creating..." : "Create Link"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
