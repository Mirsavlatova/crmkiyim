import { useState } from "react";
import { Layout } from "@/components/layout";
import { useAuth } from "@/contexts/auth-context";
import { 
  useListOrders, getListOrdersQueryKey, useCreateOrder, useUpdateOrder, useDeleteOrder, Order, 
  useListProducts, getListProductsQueryKey,
  useListCustomers, getListCustomersQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Search, Plus, Edit2, Trash2, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

const orderItemSchema = z.object({
  productId: z.coerce.number().min(1, "Product is required"),
  quantity: z.coerce.number().min(1, "Quantity must be at least 1"),
  unitPrice: z.coerce.number().min(0, "Unit price must be >= 0"),
});

const orderSchema = z.object({
  customerId: z.coerce.number().min(1, "Customer is required"),
  paymentStatus: z.enum(["pending", "partial", "paid", "overdue"]).default("pending"),
  deliveryStatus: z.enum(["pending", "processing", "shipped", "delivered", "cancelled"]).default("pending"),
  notes: z.string().optional(),
  items: z.array(orderItemSchema).min(1, "At least one item is required"),
});

type OrderFormValues = z.infer<typeof orderSchema>;

export default function Orders() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [search, setSearch] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<string>("all");
  const [deliveryStatus, setDeliveryStatus] = useState<string>("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editOrder, setEditOrder] = useState<Order | null>(null);

  const assignedTo = user?.role === "sales_employee" ? user.id : undefined;

  const { data: orders, isLoading } = useListOrders(
    { 
      search: search || undefined, 
      paymentStatus: paymentStatus !== "all" ? paymentStatus : undefined,
      status: deliveryStatus !== "all" ? deliveryStatus : undefined,
      assignedTo
    },
    { 
      query: { 
        queryKey: getListOrdersQueryKey({ 
          search: search || undefined, 
          paymentStatus: paymentStatus !== "all" ? paymentStatus : undefined,
          status: deliveryStatus !== "all" ? deliveryStatus : undefined,
          assignedTo
        }) 
      } 
    }
  );

  const { data: customers } = useListCustomers(
    { assignedTo },
    { query: { queryKey: getListCustomersQueryKey({ assignedTo }) } }
  );

  const { data: products } = useListProducts(
    {},
    { query: { queryKey: getListProductsQueryKey({}) } }
  );

  const createMutation = useCreateOrder();
  const updateMutation = useUpdateOrder();
  const deleteMutation = useDeleteOrder();

  const form = useForm<OrderFormValues>({
    resolver: zodResolver(orderSchema),
    defaultValues: {
      customerId: 0,
      paymentStatus: "pending",
      deliveryStatus: "pending",
      notes: "",
      items: [{ productId: 0, quantity: 1, unitPrice: 0 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const onSubmit = async (data: OrderFormValues) => {
    try {
      if (editOrder) {
        // Can only update status/notes via API schema right now
        await updateMutation.mutateAsync({ 
          id: editOrder.id, 
          data: {
            paymentStatus: data.paymentStatus,
            deliveryStatus: data.deliveryStatus,
            notes: data.notes
          } 
        });
        toast({ title: "Order status updated successfully" });
      } else {
        await createMutation.mutateAsync({ data });
        toast({ title: "Order created successfully" });
      }
      queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
      setIsCreateOpen(false);
      setEditOrder(null);
      form.reset();
    } catch (error: any) {
      toast({ title: "Error saving order", description: error.message, variant: "destructive" });
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm("Are you sure you want to delete this order?")) {
      try {
        await deleteMutation.mutateAsync({ id });
        queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
        toast({ title: "Order deleted successfully" });
      } catch (error: any) {
        toast({ title: "Error deleting order", description: error.message, variant: "destructive" });
      }
    }
  };

  const openEdit = (order: Order) => {
    setEditOrder(order);
    form.reset({
      customerId: order.customerId,
      paymentStatus: order.paymentStatus,
      deliveryStatus: order.deliveryStatus,
      notes: order.notes || "",
      items: order.items?.map(i => ({ productId: i.productId, quantity: i.quantity, unitPrice: i.unitPrice })) || [],
    });
    setIsCreateOpen(true);
  };

  const formatCurrency = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Orders</h1>
            <p className="text-muted-foreground mt-1">Manage wholesale orders and fulfillment.</p>
          </div>
          
          <Dialog open={isCreateOpen} onOpenChange={(open) => {
            setIsCreateOpen(open);
            if (!open) { setEditOrder(null); form.reset(); }
          }}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" /> Create Order</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editOrder ? "Update Order Status" : "Create New Order"}</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField control={form.control} name="customerId" render={({ field }) => (
                      <FormItem><FormLabel>Customer</FormLabel>
                        <Select onValueChange={(val) => field.onChange(parseInt(val))} value={field.value ? field.value.toString() : ""} disabled={!!editOrder}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger></FormControl>
                          <SelectContent>
                            {customers?.map(c => (
                              <SelectItem key={c.id} value={c.id.toString()}>{c.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      <FormMessage /></FormItem>
                    )} />
                    <div className="grid grid-cols-2 gap-2">
                      <FormField control={form.control} name="paymentStatus" render={({ field }) => (
                        <FormItem><FormLabel>Payment</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl><SelectTrigger><SelectValue placeholder="Payment" /></SelectTrigger></FormControl>
                            <SelectContent>
                              <SelectItem value="pending">Pending</SelectItem>
                              <SelectItem value="partial">Partial</SelectItem>
                              <SelectItem value="paid">Paid</SelectItem>
                              <SelectItem value="overdue">Overdue</SelectItem>
                            </SelectContent>
                          </Select>
                        <FormMessage /></FormItem>
                      )} />
                      <FormField control={form.control} name="deliveryStatus" render={({ field }) => (
                        <FormItem><FormLabel>Delivery</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl><SelectTrigger><SelectValue placeholder="Delivery" /></SelectTrigger></FormControl>
                            <SelectContent>
                              <SelectItem value="pending">Pending</SelectItem>
                              <SelectItem value="processing">Processing</SelectItem>
                              <SelectItem value="shipped">Shipped</SelectItem>
                              <SelectItem value="delivered">Delivered</SelectItem>
                              <SelectItem value="cancelled">Cancelled</SelectItem>
                            </SelectContent>
                          </Select>
                        <FormMessage /></FormItem>
                      )} />
                    </div>
                  </div>

                  {!editOrder && (
                    <div className="space-y-3 border p-4 rounded-md">
                      <div className="flex justify-between items-center">
                        <h4 className="font-medium text-sm">Order Items</h4>
                        <Button type="button" variant="outline" size="sm" onClick={() => append({ productId: 0, quantity: 1, unitPrice: 0 })}>
                          <Plus className="w-3 h-3 mr-1" /> Add Item
                        </Button>
                      </div>
                      
                      {fields.map((field, index) => (
                        <div key={field.id} className="flex gap-2 items-start">
                          <FormField control={form.control} name={`items.${index}.productId`} render={({ field }) => (
                            <FormItem className="flex-1"><FormControl>
                              <Select onValueChange={(val) => {
                                field.onChange(parseInt(val));
                                // Auto-fill price
                                const product = products?.find(p => p.id === parseInt(val));
                                if (product) {
                                  form.setValue(`items.${index}.unitPrice`, product.salePrice);
                                }
                              }} value={field.value ? field.value.toString() : ""}>
                                <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                                <SelectContent>
                                  {products?.map(p => (
                                    <SelectItem key={p.id} value={p.id.toString()}>{p.name} ({p.sku})</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </FormControl><FormMessage /></FormItem>
                          )} />
                          <FormField control={form.control} name={`items.${index}.quantity`} render={({ field }) => (
                            <FormItem className="w-20"><FormControl><Input type="number" min="1" {...field} placeholder="Qty" /></FormControl><FormMessage /></FormItem>
                          )} />
                          <FormField control={form.control} name={`items.${index}.unitPrice`} render={({ field }) => (
                            <FormItem className="w-24"><FormControl><Input type="number" step="0.01" min="0" {...field} placeholder="Price" /></FormControl><FormMessage /></FormItem>
                          )} />
                          <Button type="button" variant="ghost" size="icon" className="text-destructive mt-0.5" onClick={() => remove(index)} disabled={fields.length === 1}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  <FormField control={form.control} name="notes" render={({ field }) => (
                    <FormItem><FormLabel>Notes</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                  )} />

                  <DialogFooter>
                    <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                      {editOrder ? "Save Changes" : "Create Order"}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 items-center bg-card p-4 rounded-lg border">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Search by order number or customer..." 
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={paymentStatus} onValueChange={setPaymentStatus}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Payment Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Payments</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="partial">Partial</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
            </SelectContent>
          </Select>
          <Select value={deliveryStatus} onValueChange={setDeliveryStatus}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Delivery Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Deliveries</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="processing">Processing</SelectItem>
              <SelectItem value="shipped">Shipped</SelectItem>
              <SelectItem value="delivered">Delivered</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="bg-card rounded-lg border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Delivery</TableHead>
                <TableHead>Rep</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-16 ml-auto" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-16 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : orders?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No orders found
                  </TableCell>
                </TableRow>
              ) : (
                orders?.map((order) => (
                  <TableRow key={order.id} className="hover:bg-muted/50">
                    <TableCell className="font-mono text-sm font-medium">{order.orderNumber}</TableCell>
                    <TableCell className="font-medium">{order.customerName}</TableCell>
                    <TableCell className="text-muted-foreground">{format(new Date(order.createdAt), "MMM d, yyyy")}</TableCell>
                    <TableCell className="text-right font-medium">{formatCurrency(order.totalAmount)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={
                        order.paymentStatus === 'paid' ? 'bg-green-100 text-green-800 border-green-200' :
                        order.paymentStatus === 'overdue' ? 'bg-red-100 text-red-800 border-red-200' :
                        order.paymentStatus === 'partial' ? 'bg-blue-100 text-blue-800 border-blue-200' :
                        'bg-amber-100 text-amber-800 border-amber-200'
                      }>
                        {order.paymentStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={
                        order.deliveryStatus === 'delivered' ? 'bg-green-100 text-green-800 border-green-200' :
                        order.deliveryStatus === 'shipped' ? 'bg-blue-100 text-blue-800 border-blue-200' :
                        order.deliveryStatus === 'cancelled' ? 'bg-gray-100 text-gray-800 border-gray-200' :
                        order.deliveryStatus === 'processing' ? 'bg-purple-100 text-purple-800 border-purple-200' :
                        'bg-amber-100 text-amber-800 border-amber-200'
                      }>
                        {order.deliveryStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">{order.assignedToName || '-'}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(order)}>
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleDelete(order.id)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </Layout>
  );
}