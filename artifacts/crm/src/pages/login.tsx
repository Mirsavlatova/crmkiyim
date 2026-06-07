import { useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Shirt } from "lucide-react";
import { Redirect } from "wouter";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const { login, user, isLoading } = useAuth();

  if (isLoading) return null;
  if (user) return <Redirect to="/" />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await login({ username, password });
  };

  const fillDemo = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 dark:bg-slate-900">
      <div className="max-w-md w-full px-4">
        <div className="text-center mb-8">
          <div className="mx-auto w-16 h-16 bg-primary text-primary-foreground flex items-center justify-center rounded-xl mb-4 shadow-lg">
            <Shirt size={32} />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">Kiyim-Kechak CRM</h1>
          <p className="text-gray-500 mt-2">Sign in to manage your wholesale operations</p>
        </div>

        <Card className="shadow-xl">
          <form onSubmit={handleSubmit}>
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <Input 
                    id="username" 
                    value={username} 
                    onChange={(e) => setUsername(e.target.value)} 
                    required 
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input 
                    id="password" 
                    type="password" 
                    value={password} 
                    onChange={(e) => setPassword(e.target.value)} 
                    required 
                  />
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex-col gap-4">
              <Button className="w-full" type="submit">Sign In</Button>
              
              <div className="w-full text-xs text-gray-500 mt-4 border-t pt-4">
                <p className="font-semibold mb-2">Demo Credentials:</p>
                <div className="grid grid-cols-1 gap-2">
                  <button type="button" onClick={() => fillDemo('admin', 'admin123')} className="text-left hover:text-primary transition-colors">Admin: admin / admin123</button>
                  <button type="button" onClick={() => fillDemo('manager', 'manager123')} className="text-left hover:text-primary transition-colors">Manager: manager / manager123</button>
                  <button type="button" onClick={() => fillDemo('employee', 'employee123')} className="text-left hover:text-primary transition-colors">Employee: employee / employee123</button>
                </div>
              </div>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
}
