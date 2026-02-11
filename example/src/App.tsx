import { useState, useEffect } from "react";
import {
  Authenticated,
  Unauthenticated,
  AuthLoading,
  useMutation,
} from "convex/react";
import { api } from "../convex/_generated/api";
import { AuthScreen } from "@/components/auth";
import { Header } from "@/components/header";
import { Dashboard } from "@/components/dashboard";
import { LinkDetail } from "@/components/link-detail";
import { CreateLinkDialog } from "@/components/create-link-dialog";
import { Toaster } from "@/components/ui/sonner";

type View = { kind: "dashboard" } | { kind: "detail"; code: string };

function App() {
  return (
    <>
      <AuthLoading>
        <div className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </AuthLoading>
      <Unauthenticated>
        <AuthScreen />
      </Unauthenticated>
      <Authenticated>
        <AuthenticatedApp />
      </Authenticated>
      <Toaster />
    </>
  );
}

function AuthenticatedApp() {
  const [view, setView] = useState<View>({ kind: "dashboard" });
  const [createOpen, setCreateOpen] = useState(false);

  const initConfig = useMutation(api.links.initConfig);
  useEffect(() => {
    initConfig().catch(() => {});
  }, [initConfig]);

  return (
    <div className="min-h-screen">
      <Header onCreateLink={() => setCreateOpen(true)} />

      <main className="mx-auto max-w-6xl px-6 py-6">
        {view.kind === "dashboard" && (
          <Dashboard
            onSelectLink={(code) => setView({ kind: "detail", code })}
          />
        )}
        {view.kind === "detail" && (
          <LinkDetail
            code={view.code}
            onBack={() => setView({ kind: "dashboard" })}
          />
        )}
      </main>

      <CreateLinkDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(code) => setView({ kind: "detail", code })}
      />
    </div>
  );
}

export default App;
