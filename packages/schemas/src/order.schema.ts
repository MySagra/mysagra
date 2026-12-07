import { z } from 'zod'
import { decimalString } from './common.schema'
import { AppliedDiscountCodeSchema, DiscountCodeSchema } from './discount.schema'

export const OrderStatusSchema = z.enum(["PENDING", "CONFIRMED", "PARTIAL", "COMPLETED", "PICKED_UP", "CANCELLED"]).meta({
    id: "OrderStatus",
    description: "Order fulfillment status",
    example: "PENDING"
})

export const PaymentMethodSchema = z.enum(["CASH", "CARD"]).meta({
    id: "PaymentMethod",
    description: "Payment method used",
    example: "CASH"
})

export const OrderItemInputSchema = z.object({
    foodId: z.cuid().meta({
        description: "Food item identifier"
    }),
    quantity: z.number().int().min(1).meta({
        description: "Quantity ordered",
        example: 2
    }),
    notes: z.string().optional().meta({
        description: "Special instructions for this item"
    }),
    surcharge: z.number().default(0).meta({
        description: "Additional charge for this item"
    })
}).meta({
    id: "OrderItemInput",
    description: "Food item included in an order"
})

export const OrderItemSchema = z.object({
    id: z.cuid().meta({
        description: "Unique identifier for order item"
    }),
    quantity: z.number().int().meta({
        description: "Quantity ordered"
    }),
    notes: z.string().nullish().meta({
        description: "Special instructions"
    }),
    foodId: z.cuid(),
    unitPrice: decimalString("Price per unit at order time"),
    unitSurcharge: decimalString("Surcharge per unit at order time"),
    total: decimalString("Total price for this item")
}).meta({
    id: "OrderItem",
    description: "Order item entity with food reference"
})

export const OrderItemResponseSchema = OrderItemSchema.omit({ foodId: true }).extend({
    food: z.object({
        id: z.string().meta({ description: "Food item identifier" }),
        name: z.string().meta({ description: "Food item name" }),
        price: decimalString("Food item base price")
    }).optional().meta({ description: "Food item details" })
}).meta({
    id: "OrderItemResponse",
    description: "Order item in confirmed order with food details and pricing"
})

const ConfirmationDataSchema = z.object({
    paymentMethod: PaymentMethodSchema.meta({
        description: "How the order was/will be paid"
    }),
    cashRegisterId: z.cuid().meta({
        description: "Cash register processing the order"
    }),
    discount: z.number().min(0).default(0).meta({
        description: "Manual discount applied by the operator (the discount code amount is computed by the server)"
    }),
    discountCode: DiscountCodeSchema.optional().meta({
        description: "Single-use discount code to redeem, its amount is computed by the server and applied before the manual discount",
        example: "X4HD-ZYT6"
    }),
    customer: z.string().min(1).nullish().meta({
        description: "Updated customer name (null removes it)",
        example: "John Doe"
    }),
    table: z.string().min(1).nullish().meta({
        description: "Table number or location identifier (null removes it)",
        example: "Table 5"
    })
}).meta({
    id: "ConfirmationData",
    description: "Order confirmation details"
})

export const CreateOrderSchema = z.object({
    table: z.string().min(1).nullish().meta({
        description: "Table number or location identifier, null when not used",
        example: "Table 5"
    }),
    customer: z.string().min(1).nullish().meta({
        description: "Customer name, null when not used",
        example: "John Doe"
    }),
    orderItems: z.array(OrderItemInputSchema)
        .min(1).meta({
            description: "Items in the order"
        }),
    confirm: ConfirmationDataSchema.optional().meta({
        description: "Immediate confirmation data"
    })
}).meta({
    id: "CreateOrderRequest",
    description: "Payload to create a new order"
})

export const ConfirmOrderSchema = ConfirmationDataSchema.extend({
    orderItems: z.array(OrderItemInputSchema).optional().meta({
        description: "Optional updated items"
    })
}).meta({
    id: "ConfirmOrderRequest",
    description: "Payload to confirm/checkout an order"
})

export const PatchOrderSchema = z.object({
    status: OrderStatusSchema.meta({
        description: "New order status"
    })
}).meta({
    id: "PatchOrderRequest",
    description: "Payload to update order status"
})

export const GetOrdersQuerySchema = z.object({
    search: z.string().optional().meta({
        description: "Search by table, customer, or display code"
    }),
    displayCode: z.string().min(3).max(5).optional().meta({
        description: "Filter by 3 to 5 character display code"
    }),
    ticketNumber: z.coerce.number().int().positive().optional().meta({
        description: "Filter by ticket number (the kitchen order ticket / comanda number)"
    }),
    page: z.coerce.number().int().positive().default(1).meta({
        description: "Page number for pagination"
    }),
    limit: z.coerce.number().int().min(20).positive().max(100).default(20).meta({
        description: "Items per page"
    }),
    sortBy: z.enum(['createdAt', 'confirmedAt', 'completedAt']).optional().default('createdAt').meta({
        description: "Sort field"
    }),
    onlyDiscounted: z
        .preprocess((value) => value === 'true', z.boolean()).default(false),
    status: z.preprocess(
        (val) => {
            if (!val) return undefined;
            return Array.isArray(val) ? val : [val];
        },
        z.array(OrderStatusSchema).optional().meta({
            description: "Filter by status(es)"
        })
    ),
    food: z.preprocess(
        (val) => {
            if (!val) return undefined;
            return Array.isArray(val) ? val : [val];
        },
        z.array(z.cuid()).optional().meta({
            description: "Filter orders containing at least one of these food IDs"
        })
    ),
    category: z.preprocess(
        (val) => {
            if (!val) return undefined;
            return Array.isArray(val) ? val : [val];
        },
        z.array(z.cuid()).optional().meta({
            description: "Filter orders containing at least one food from these category IDs"
        })
    ),
    dateFrom: z.coerce.date().optional().meta({
        description: "Filter orders created after this date"
    }),
    dateTo: z.coerce.date().optional().meta({
        description: "Filter orders created before this date"
    }),
    include: z.preprocess(
        (val) => {
            if (!val) return undefined;
            return Array.isArray(val) ? val : [val];
        },
        z.array(z.enum(["ordersStationsStates", "items", "discountCode"])).optional().meta({
            description: "Relations to include: `ordersStationsStates`, `items`, `discountCode` (the redeemed code and its campaign)"
        })
    )
}).meta({
    id: "GetOrdersQuery",
    description: "Query parameters for listing orders"
})

export const OrderIdParamSchema = z.object({
    id: z.cuid().meta({
        description: "Unique orderId cuid"
    })
}).meta({
    id: "OrderIdParam",
    description: "Path parameter for numeric order ID"
})

export const OrderCodeSchema = z.string().regex(/^[A-Z0-9]+$/).min(3).meta({
    description: "3+ character alphanumeric display code",
    example: "ABC123"
})

export const OrderResponseSchema = z.object({
    id: z.cuid().meta({
        description: "Unique order identifier"
    }),
    displayCode: OrderCodeSchema.meta({
        description: "Customer-facing code for order reference"
    }),
    ticketNumber: z.number().int().nullish().meta({
        description: "Kitchen printer ticket number"
    }),
    table: z.string().nullable().meta({
        description: "Table/location identifier, null when not used"
    }),
    customer: z.string().nullable().meta({
        description: "Customer name, null when not used"
    }),
    status: OrderStatusSchema.meta({
        description: "Current order status"
    }),
    createdAt: z.date().meta({
        description: "Order creation timestamp"
    }),
    confirmedAt: z.date().nullish().meta({
        description: "Timestamp when order was confirmed"
    }),
    completedAt: z.date().nullish().meta({
        description: "Timestamp when order was completed"
    }),
    subTotal: decimalString("Sub-total before discounts/charges"),
    total: decimalString("Final total amount"),
    discount: decimalString("Total discount applied (manualDiscount + campaignDiscount)"),
    manualDiscount: decimalString("Discount applied by the operator"),
    campaignDiscount: decimalString("Discount computed from the redeemed discount code"),
    surcharge: decimalString("Total additional charges"),
    paymentMethod: PaymentMethodSchema.nullish().meta({
        description: "Payment method used"
    }),
    userId: z.cuid().meta({
        description: "User CUID that confirmed/created the order"
    }),
    cashRegisterId: z.cuid().meta({
        description: "Cash register CUID that confirmed/created the order"
    }),
    orderItems: z.array(OrderItemResponseSchema).optional().meta({
        description: "Order items with pricing"
    }),
    discountCode: AppliedDiscountCodeSchema.nullable().optional().meta({
        description: "Discount code redeemed on the order, null if none. Present only with include=discountCode"
    })
}).meta({
    id: "OrderResponse",
    description: "Complete order entity with items and pricing"
})

export const OrdersResponseSchema = z.array(OrderResponseSchema.omit({ orderItems: true }))

export const IngredientSchema = z.object({
    id: z.cuid().meta({ description: "Ingredient identifier" }),
    name: z.string().meta({ description: "Ingredient name" })
}).meta({
    id: "Ingredient",
    description: "Food ingredient"
})

export const FoodDetailSchema = z.object({
    id: z.cuid().meta({ description: "Food item identifier" }),
    name: z.string().meta({ description: "Food item name" }),
    description: z.string().nullish().meta({ description: "Food item description" }),
    price: decimalString("Food item base price"),
    printerId: z.string().nullish().meta({ description: "Printer assigned to this food item" }),
    separateTicket: z.boolean().meta({ description: "Whether the printer prints this item on its own pickup ticket" }),
    ingredients: z.array(IngredientSchema).meta({ description: "List of ingredients" })
}).meta({
    id: "FoodDetail",
    description: "Food item with full details and ingredients"
})

export const CategorizedOrderItemSchema = z.object({
    id: z.cuid().meta({ description: "Order item identifier" }),
    quantity: z.number().int().meta({ description: "Quantity ordered" }),
    notes: z.string().nullish().meta({ description: "Special instructions for this item" }),
    total: decimalString("Total price for this item"),
    unitPrice: decimalString("Price per unit at order time"),
    unitSurcharge: decimalString("Surcharge per unit at order time"),
    food: FoodDetailSchema
}).meta({
    id: "CategorizedOrderItem",
    description: "Order item with full food and ingredient details"
})

export const CategoryItemGroupSchema = z.object({
    category: z.object({
        id: z.cuid().meta({ description: "Category identifier" }),
        name: z.string().meta({ description: "Category name" })
    }).meta({ description: "Food category" }),
    items: z.array(CategorizedOrderItemSchema).meta({ description: "Items belonging to this category" })
}).meta({
    id: "CategoryItemGroup",
    description: "Group of order items belonging to the same food category"
})

export const OrderDetailResponseSchema = z.object({
    id: z.cuid().meta({ description: "Unique order identifier" }),
    displayCode: z.string().meta({ description: "Customer-facing display code", example: "A1B" }),
    ticketNumber: z.number().int().nullish().meta({ description: "Kitchen printer ticket number" }),
    table: z.string().nullable().meta({ description: "Table/location identifier, null when not used" }),
    customer: z.string().nullable().meta({ description: "Customer name, null when not used" }),
    status: OrderStatusSchema.meta({ description: "Current order status" }),
    createdAt: z.date().meta({ description: "Order creation timestamp" }),
    confirmedAt: z.date().nullish().meta({ description: "Timestamp when order was confirmed" }),
    completedAt: z.date().nullish().meta({ description: "Timestamp when order was completed" }),
    subTotal: decimalString("Sub-total before discounts/surcharges"),
    total: decimalString("Final total amount"),
    discount: decimalString("Total discount applied (manualDiscount + campaignDiscount)"),
    manualDiscount: decimalString("Discount applied by the operator"),
    campaignDiscount: decimalString("Discount computed from the redeemed discount code"),
    surcharge: decimalString("Total surcharge applied"),
    paymentMethod: PaymentMethodSchema.nullish().meta({ description: "Payment method used" }),
    userId: z.string().nullish().meta({ description: "ID of the user who confirmed the order" }),
    cashRegisterId: z.string().nullish().meta({ description: "Cash register that processed the order" }),
    discountCode: AppliedDiscountCodeSchema.nullable().meta({ description: "Discount code redeemed on the order, null if none" }),
    categorizedItems: z.array(CategoryItemGroupSchema).meta({ description: "Order items grouped by food category" })
}).meta({
    id: "OrderDetailResponse",
    description: "Full order details with items grouped by food category, including food and ingredient info"
})

export const ReprintOrderSchema = z.object({
    orderItems: z.array(z.cuid()).optional().meta({
        description: "Specific order items to reprint"
    }),
    reprintReceipt: z.boolean().meta({
        description: "Whether to reprint customer receipt"
    })
}).refine(data => data.orderItems || data.reprintReceipt, {
    message: "At least one of 'orderItems' or 'reprintReceipt' must be provided"
}).meta({
    id: "ReprintOrderRequest",
    description: "Payload to reprint order or receipt"
})

export type OrderStatus = z.infer<typeof OrderStatusSchema>
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>

export type CreateOrderInput = z.infer<typeof CreateOrderSchema>
export type ConfirmOrderInput = z.infer<typeof ConfirmOrderSchema>
export type PatchOrderInput = z.infer<typeof PatchOrderSchema>

export type GetOrdersQuery = z.infer<typeof GetOrdersQuerySchema>
export type OrderIdParam = z.infer<typeof OrderIdParamSchema>
export type OrderResponse = z.infer<typeof OrderResponseSchema>
export type OrderItemInput = z.infer<typeof OrderItemInputSchema>
export type OrderItem = z.infer<typeof OrderItemSchema>
export type OrderItemResponse = z.infer<typeof OrderItemResponseSchema>
export type ConfirmationData = z.infer<typeof ConfirmationDataSchema>

export type ReprintOrder = z.infer<typeof ReprintOrderSchema>

export type Ingredient = z.infer<typeof IngredientSchema>
export type FoodDetail = z.infer<typeof FoodDetailSchema>
export type CategorizedOrderItem = z.infer<typeof CategorizedOrderItemSchema>
export type CategoryItemGroup = z.infer<typeof CategoryItemGroupSchema>
export type OrderDetailResponse = z.infer<typeof OrderDetailResponseSchema>
