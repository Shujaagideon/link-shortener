import { useState } from "react";
import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

export function AuthScreen() {
  const [flow, setFlow] = useState<"signIn" | "signUp">("signIn");

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-primary">
            <Link2 className="h-6 w-6 text-primary-foreground" />
          </div>
          <CardTitle className="text-xl">Link Shortener</CardTitle>
          <CardDescription>Sign in to manage your short links</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs
            value={flow}
            onValueChange={(value) => setFlow(value as "signIn" | "signUp")}
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signIn">Sign In</TabsTrigger>
              <TabsTrigger value="signUp">Create Account</TabsTrigger>
            </TabsList>
            <TabsContent value="signIn">
              <EmailAuth flow="signIn" />
            </TabsContent>
            <TabsContent value="signUp">
              <EmailAuth flow="signUp" />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

function EmailAuth({ flow }: { flow: "signIn" | "signUp" }) {
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (flow === "signUp") {
        const { error } = await authClient.signUp.email({
          name,
          email,
          password,
        });
        if (error) {
          throw error;
        }
      } else {
        const { error } = await authClient.signIn.email({ email, password });
        if (error) {
          throw error;
        }
      }
    } catch {
      toast.error(
        flow === "signIn"
          ? "Invalid email or password"
          : "Could not create account",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      {flow === "signUp" && (
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          placeholder="Enter password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading
          ? "Please wait..."
          : flow === "signIn"
            ? "Sign In"
            : "Create Account"}
      </Button>
    </form>
  );
}
