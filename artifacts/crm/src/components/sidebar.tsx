import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/auth-context";
import { 
  LayoutDashboard, 
  Users, 
  Package, 
  ShoppingCart, 
  Archive, 
  BarChart3, 
  Settings, 
  LogOut,
  Shirt,
  KeyRound,
  ChevronUp
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

export function Sidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [changePassOpen, setChangePassOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (!user) return null;

  const routes = [
    { name: "Dashboard", path: "/", icon: LayoutDashboard, roles: ["admin", "sales_manager", "sales_employee"] },
    { name: user.role === "sales_employee" ? "My Customers" : "Customers", path: "/customers", icon: Users, roles: ["admin", "sales_manager", "sales_employee"] },
    { name: "Products", path: "/products", icon: Package, roles: ["admin", "sales_manager"] },
    { name: user.role === "sales_employee" ? "My Orders" : "Orders", path: "/orders", icon: ShoppingCart, roles: ["admin", "sales_manager", "sales_employee"] },
    { name: "Inventory", path: "/inventory", icon: Archive, roles: ["admin", "sales_manager"] },
    { name: "Reports", path: "/reports", icon: BarChart3, roles: ["admin", "sales_manager"] },
    { name: "Users", path: "/settings/users", icon: Settings, roles: ["admin"] },
  ];

  const filteredRoutes = routes.filter(route => route.roles.includes(user.role));

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }
    if (newPassword.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem("crm_token");
      const res = await fetch("/api/auth/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to change password");
      }
      toast({ title: "Password changed successfully" });
      setChangePassOpen(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      toast({ title: err.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="w-64 bg-sidebar text-sidebar-foreground border-r border-sidebar-border flex flex-col h-screen fixed top-0 left-0">
        <div className="p-6 flex items-center gap-3">
          <div className="bg-primary text-primary-foreground p-2 rounded-md">
            <Shirt size={24} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Kiyim-Kechak</h1>
            <p className="text-xs text-sidebar-foreground/50">CRM v1.0</p>
          </div>
        </div>
        
        <nav className="flex-1 px-4 space-y-1 mt-4 overflow-y-auto">
          {filteredRoutes.map((route) => (
            <Link key={route.path} href={route.path}>
              <div className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md cursor-pointer transition-colors",
                location === route.path 
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" 
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}>
                <route.icon size={18} />
                <span>{route.name}</span>
              </div>
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-sidebar-border" ref={menuRef}>
          {menuOpen && (
            <div className="mb-2 bg-card border rounded-lg shadow-lg overflow-hidden text-sm">
              <div className="px-3 py-2 border-b">
                <p className="font-medium text-foreground">{user.fullName}</p>
                <p className="text-xs text-muted-foreground">@{user.username}</p>
              </div>
              <button
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-muted transition-colors text-left text-foreground"
                onClick={() => { setChangePassOpen(true); setMenuOpen(false); }}
              >
                <KeyRound size={14} />
                Change Password
              </button>
              <button
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-destructive/10 transition-colors text-left text-destructive"
                onClick={() => { logout(); setMenuOpen(false); }}
              >
                <LogOut size={14} />
                Logout
              </button>
            </div>
          )}
          <button
            onClick={() => setMenuOpen(o => !o)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-md cursor-pointer transition-colors hover:bg-sidebar-accent/50"
          >
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-bold text-primary-foreground flex-shrink-0">
              {user.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="flex flex-col flex-1 text-left min-w-0">
              <span className="text-sm font-medium leading-none truncate">{user.fullName}</span>
              <span className="text-xs text-sidebar-foreground/60 capitalize mt-1">{user.role.replace(/_/g, ' ')}</span>
            </div>
            <ChevronUp size={14} className={cn("text-sidebar-foreground/40 flex-shrink-0 transition-transform", menuOpen ? "" : "rotate-180")} />
          </button>
        </div>
      </div>

      <Dialog open={changePassOpen} onOpenChange={setChangePassOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Change Password</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleChangePassword} className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label htmlFor="current-password">Current Password</Label>
              <Input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm New Password</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setChangePassOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Change Password"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
