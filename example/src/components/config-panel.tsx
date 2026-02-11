import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ConfigPanel() {
  const config = useQuery(api.links.getConfig, {});

  if (!config) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Component Configuration</CardTitle>
        <CardDescription>
          Current link shortener component settings
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Default Redirect</p>
            <p className="font-medium">
              {config.defaultRedirectType}{" "}
              {config.defaultRedirectType === 301 ? "Permanent" : "Temporary"}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">UTM Config</p>
            <p className="font-medium capitalize">{config.defaultUtmConfig}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Rate Limit</p>
            <p className="font-medium">
              {config.rateLimitEnabled
                ? `${config.rateLimitPerMinute}/min`
                : "Disabled"}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
