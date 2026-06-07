import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, LoginInput, AuthResponse } from "@workspace/api-client-react";
import { useLogin, useLogout, useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (data: LoginInput) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const loginMutation = useLogin();
  const logoutMutation = useLogout();
  
  // We don't want to useGetMe if there is no token in localStorage
  const localToken = typeof window !== 'undefined' ? localStorage.getItem("crm_token") : null;

  const { data: meData, isLoading: meLoading } = useGetMe({
    query: {
      enabled: !!localToken,
      retry: false,
    }
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem("crm_token");
      const storedUser = localStorage.getItem("crm_user");
      
      if (storedToken) {
        setToken(storedToken);
      }
      
      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser));
        } catch (e) {
          localStorage.removeItem("crm_user");
        }
      }
      
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (meData) {
      setUser(meData);
      localStorage.setItem("crm_user", JSON.stringify(meData));
    }
  }, [meData]);

  const handleLogin = async (data: LoginInput) => {
    try {
      const response = await loginMutation.mutateAsync({ data });
      setToken(response.token);
      setUser(response.user);
      localStorage.setItem("crm_token", response.token);
      localStorage.setItem("crm_user", JSON.stringify(response.user));
      queryClient.setQueryData(getGetMeQueryKey(), response.user);
      toast({
        title: "Login successful",
        description: `Welcome back, ${response.user.fullName}`,
      });
      setLocation("/");
    } catch (error: any) {
      toast({
        title: "Login failed",
        description: error?.message || "Invalid credentials",
        variant: "destructive",
      });
      throw error;
    }
  };

  const handleLogout = async () => {
    try {
      if (token) {
        await logoutMutation.mutateAsync();
      }
    } catch (error) {
      // Ignore errors on logout
    } finally {
      setToken(null);
      setUser(null);
      localStorage.removeItem("crm_token");
      localStorage.removeItem("crm_user");
      queryClient.clear();
      setLocation("/login");
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading: isLoading || (!!localToken && meLoading && !user),
        login: handleLogin,
        logout: handleLogout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
