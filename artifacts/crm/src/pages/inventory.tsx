import { useState } from "react";
import { Layout } from "@/components/layout";
import { useAuth } from "@/contexts/auth-context";
import { 
  useListInventory, getListInventoryQueryKey, 
  useListInventoryTransactions, getListInventoryTransactionsQueryKey,
  useCreateInventoryTransaction,
  useListProducts, getListProductsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { AlertCircle, ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const transactionSchema = z.object({
  productId: z.coerce.number().min(1, "Product is required"),
  type: z.enum(["in", "out", "adjustment"]),
  quantity: z.coerce.number().min(1, "Quantity must be at least 1"),
  reason: z.string().optional(),
});

type TransactionFormValues = z.infer<typeof transactionSchema>;

export default function Inventory() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [isLowStockOnly, setIsLowStockOnly] = useState(false);
  const [isTxOpen, setIsTxOpen] = useState(false);

  const { data: inventory, isLoading: isLoadingInv } = useListInventory(
    { lowStock: isLowStockOnly || undefined },
    { query: { queryKey: getListInventoryQueryKey({ lowStock: isLowStockOnly || undefined }) } }
  );

  const { data: transactions, isLoading: isLoadingTx } = useListInventoryTransactions(
    { query: { queryKey: getListInventoryTransactionsQueryKey() } }
  );

  const { data: products } = useListProducts(
    {},
    { query: { queryKey: getListProductsQueryKey({}) } }
  );

  const createTxMutation = useCreateInventoryTransaction();

  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      productId: 0,
      type: "in",
      quantity: 1,
      reason: "",
    },
  });

  const onSubmit = async (data: TransactionFormValues) => {
    try {
      await createTxMutation.mutateAsync({ data });
      toast({ title: "Transaction recorded successfully" });
      queryClient.invalidateQueries({ queryKey: getListInventoryQueryKey() });
      queryClient.invalidateQueries({ queryKey: getListInventoryTransactionsQueryKey() });
      setIsTxOpen(false);
      form.reset();
    } catch (error: any) {
      toast({ title: "Error recording transaction", description: error.message, variant: "destructive" });
    }
  };

  // Restrict access
  if (user?.role === "sales_employee") {
    return <Layout><div className="p-8">Access Denied</div></Layout>;
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Inventory</h1>
            <p className="text-muted-foreground mt-1">Manage stock levels and track warehouse movements.</p>
          </div>
          
          <Dialog open={isTxOpen} onOpenChange={(open) => {
            setIsTxOpen(open);
            if (!open) form.reset();
          }}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" /> Record Stock Movement</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Record Stock Transaction</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
                  <FormField control={form.control} name="productId" render={({ field }) => (
                    <FormItem><FormLabel>Product</FormLabel>
                      <Select onValueChange={(val) => field.onChange(parseInt(val))} value={field.value ? field.value.toString() : ""}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger></FormControl>
                        <SelectContent>
                          {products?.map(p => (
                            <SelectItem key={p.id} value={p.id.toString()}>{p.name} ({p.sku})</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    <FormMessage /></FormItem>
                  )} />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField control={form.control} name="type" render={({ field }) => (
                      <FormItem><FormLabel>Transaction Type</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="in">Stock In (+)</SelectItem>
                            <SelectItem value="out">Stock Out (-)</SelectItem>
                            <SelectItem value="adjustment">Adjustment</SelectItem>
                          </SelectContent>
                        </Select>
                      <FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="quantity" render={({ field }) => (
                      <FormItem><FormLabel>Quantity</FormLabel><FormControl><Input type="number" min="1" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                  </div>
                  <FormField control={form.control} name="reason" render={({ field }) => (
                    <FormItem><FormLabel>Reason (Optional)</FormLabel><FormControl><Input {...field} placeholder="e.g. New shipment, Damaged, Return" /></FormControl><FormMessage /></FormItem>
                  )} />
                  <DialogFooter>
                    <Button type="submit" disabled={createTxMutation.isPending}>Submit Transaction</Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        <Tabs defaultValue="stock" className="w-full">
          <TabsList className="grid w-[400px] grid-cols-2">
            <TabsTrigger value="stock">Current Stock</TabsTrigger>
            <TabsTrigger value="transactions">Transaction History</TabsTrigger>
          </TabsList>
          
          <TabsContent value="stock" className="space-y-4 pt-4">
            <div className="flex justify-end">
              <Button 
                variant={isLowStockOnly ? "secondary" : "outline"} 
                onClick={() => setIsLowStockOnly(!isLowStockOnly)}
                className="gap-2"
              >
                <AlertCircle className={`w-4 h-4 ${isLowStockOnly ? "text-amber-500" : ""}`} />
                {isLowStockOnly ? "Showing Low Stock" : "Show Low Stock Only"}
              </Button>
            </div>
            
            <div className="bg-card rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SKU</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Stock Level</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoadingInv ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-40" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-16 ml-auto" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                      </TableRow>
                    ))
                  ) : inventory?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                        No inventory data found
                      </TableCell>
                    </TableRow>
                  ) : (
                    inventory?.map((item) => (
                      <TableRow key={item.productId} className="hover:bg-muted/50">
                        <TableCell className="font-mono text-sm">{item.sku}</TableCell>
                        <TableCell className="font-medium text-primary">{item.productName}</TableCell>
                        <TableCell className="capitalize">{item.category}</TableCell>
                        <TableCell className="text-right">
                          <span className={`font-bold ${item.isLowStock ? 'text-amber-600' : ''}`}>
                            {item.stockQuantity}
                          </span>
                        </TableCell>
                        <TableCell>
                          {item.isLowStock ? (
                            <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-200">
                              Low Stock (≤ {item.lowStockThreshold})
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-green-100 text-green-800 border-green-200">
                              In Stock
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
          
          <TabsContent value="transactions" className="pt-4">
            <div className="bg-card rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>User</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoadingTx ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-40" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-16 ml-auto" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                      </TableRow>
                    ))
                  ) : transactions?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                        No transactions found
                      </TableCell>
                    </TableRow>
                  ) : (
                    transactions?.map((tx) => (
                      <TableRow key={tx.id} className="hover:bg-muted/50">
                        <TableCell className="text-sm text-muted-foreground">
                          {format(new Date(tx.createdAt), "MMM d, yyyy HH:mm")}
                        </TableCell>
                        <TableCell className="font-medium text-primary">{tx.productName}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {tx.type === 'in' ? <ArrowUp className="w-3 h-3 text-green-600" /> : 
                             tx.type === 'out' ? <ArrowDown className="w-3 h-3 text-red-600" /> : 
                             <ArrowUp className="w-3 h-3 text-blue-600" />}
                            <span className="capitalize">{tx.type}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {tx.type === 'out' ? '-' : '+'}{tx.quantity}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{tx.reason || '-'}</TableCell>
                        <TableCell className="text-sm">{tx.createdBy || 'System'}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}