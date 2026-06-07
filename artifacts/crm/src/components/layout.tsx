import { ReactNode } from "react";
import { Sidebar } from "./sidebar";
import { useAuth } from "@/contexts/auth-context";
import { Redirect } from "wouter";

export function Layout({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <div className="h-screen w-full flex items-center justify-center">Loading...</div>;
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      <main className="flex-1 ml-64 overflow-y-auto flex flex-col">
        <div className="p-8 flex-1">
          {children}
        </div>
      </main>
    </div>
  );
}
