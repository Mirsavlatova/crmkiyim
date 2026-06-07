import { Layout } from "@/components/layout";
import { useAuth } from "@/contexts/auth-context";
import { 
  useGetSalesReport, useGetInventoryReport, useGetCustomersReport 
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function Reports() {
  const { user } = useAuth();
  
  const { data: salesReport, isLoading: isSalesLoading } = useGetSalesReport();
  const { data: invReport, isLoading: isInvLoading } = useGetInventoryReport();
  const { data: custReport, isLoading: isCustLoading } = useGetCustomersReport();

  const formatCurrency = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
  const COLORS = ['#1e3a5f', '#2c5282', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe'];

  if (user?.role === "sales_employee") {
    return <Layout><div className="p-8">Access Denied</div></Layout>;
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports & Analytics</h1>
          <p className="text-muted-foreground mt-1">Deep dive into your business metrics.</p>
        </div>

        <Tabs defaultValue="sales" className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-3">
            <TabsTrigger value="sales">Sales</TabsTrigger>
            <TabsTrigger value="inventory">Inventory</TabsTrigger>
            <TabsTrigger value="customers">Customers</TabsTrigger>
          </TabsList>
          
          <TabsContent value="sales" className="space-y-6 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Total Revenue</CardTitle></CardHeader>
                <CardContent>
                  {isSalesLoading ? <Skeleton className="h-8 w-32" /> : <div className="text-3xl font-bold">{formatCurrency(salesReport?.totalRevenue || 0)}</div>}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Total Orders</CardTitle></CardHeader>
                <CardContent>
                  {isSalesLoading ? <Skeleton className="h-8 w-20" /> : <div className="text-3xl font-bold">{salesReport?.totalOrders || 0}</div>}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Avg Order Value</CardTitle></CardHeader>
                <CardContent>
                  {isSalesLoading ? <Skeleton className="h-8 w-24" /> : <div className="text-3xl font-bold">{formatCurrency(salesReport?.avgOrderValue || 0)}</div>}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader><CardTitle>Monthly Revenue Trend</CardTitle></CardHeader>
              <CardContent>
                {isSalesLoading ? <Skeleton className="h-[400px] w-full" /> : (
                  <div className="h-[400px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={salesReport?.byMonth || []} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#1e3a5f" stopOpacity={0.8}/>
                            <stop offset="95%" stopColor="#1e3a5f" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="month" axisLine={false} tickLine={false} />
                        <YAxis axisLine={false} tickLine={false} tickFormatter={(val) => `$${val/1000}k`} />
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <Tooltip formatter={(value: number) => formatCurrency(value)} />
                        <Area type="monotone" dataKey="revenue" stroke="#1e3a5f" fillOpacity={1} fill="url(#colorSales)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="inventory" className="space-y-6 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Total Products</CardTitle></CardHeader>
                <CardContent>
                  {isInvLoading ? <Skeleton className="h-8 w-20" /> : <div className="text-3xl font-bold">{invReport?.totalProducts || 0}</div>}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Stock Value</CardTitle></CardHeader>
                <CardContent>
                  {isInvLoading ? <Skeleton className="h-8 w-32" /> : <div className="text-3xl font-bold">{formatCurrency(invReport?.totalStockValue || 0)}</div>}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground text-amber-600">Low Stock Items</CardTitle></CardHeader>
                <CardContent>
                  {isInvLoading ? <Skeleton className="h-8 w-16" /> : <div className="text-3xl font-bold text-amber-600">{invReport?.lowStockItems || 0}</div>}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground text-red-600">Out of Stock</CardTitle></CardHeader>
                <CardContent>
                  {isInvLoading ? <Skeleton className="h-8 w-16" /> : <div className="text-3xl font-bold text-red-600">{invReport?.outOfStockItems || 0}</div>}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader><CardTitle>Inventory Value by Category</CardTitle></CardHeader>
              <CardContent>
                {isInvLoading ? <Skeleton className="h-[400px] w-full" /> : (
                  <div className="h-[400px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={invReport?.byCategory || []} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="category" axisLine={false} tickLine={false} />
                        <YAxis axisLine={false} tickLine={false} tickFormatter={(val) => `$${val/1000}k`} />
                        <Tooltip formatter={(value: number) => formatCurrency(value)} />
                        <Bar dataKey="revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="customers" className="space-y-6 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Total Customers</CardTitle></CardHeader>
                <CardContent>
                  {isCustLoading ? <Skeleton className="h-8 w-20" /> : <div className="text-3xl font-bold">{custReport?.totalCustomers || 0}</div>}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Active Customers</CardTitle></CardHeader>
                <CardContent>
                  {isCustLoading ? <Skeleton className="h-8 w-20" /> : <div className="text-3xl font-bold">{custReport?.activeCustomers || 0}</div>}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">New This Month</CardTitle></CardHeader>
                <CardContent>
                  {isCustLoading ? <Skeleton className="h-8 w-20" /> : <div className="text-3xl font-bold text-green-600">+{custReport?.newThisMonth || 0}</div>}
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card>
                <CardHeader><CardTitle>Customer Distribution</CardTitle></CardHeader>
                <CardContent>
                  {isCustLoading ? <Skeleton className="h-[300px] w-full" /> : (
                    <div className="h-[300px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={custReport?.byType || []}
                            cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5}
                            dataKey="count" nameKey="category"
                          >
                            {(custReport?.byType || []).map((_, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader><CardTitle>Top Customers by Lifetime Value</CardTitle></CardHeader>
                <CardContent>
                  {isCustLoading ? <Skeleton className="h-[300px] w-full" /> : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Customer</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead className="text-right">Orders</TableHead>
                            <TableHead className="text-right">Spent</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(custReport?.topCustomers || []).map((customer) => (
                            <TableRow key={customer.id}>
                              <TableCell className="font-medium">{customer.name}</TableCell>
                              <TableCell className="capitalize">{customer.type}</TableCell>
                              <TableCell className="text-right">{customer.totalOrders}</TableCell>
                              <TableCell className="text-right font-medium">{formatCurrency(customer.totalSpent || 0)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}