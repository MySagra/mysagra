import { z } from 'zod'
import { decimalString } from './common.schema'

export const DISCOUNT_CODES_MAX_BATCH = 1000

export const DiscountTypeEnum = z.enum(["FIXED", "PERCENT"]).meta({
    id: "DiscountType",
    description: "How the campaign value is applied: a fixed amount in euros or a percentage of the order total",
    example: "PERCENT"
})

const DiscountCampaignBase = {
    name: z.string().min(1).max(100).meta({
        description: "Name of the campaign",
        example: "Sconto volontari"
    }),
    description: z.string().max(250).nullable().meta({
        description: "Optional description of the campaign",
        example: "Buoni consegnati ai volontari della sagra"
    }),
    validFrom: z.coerce.date().nullable().meta({
        description: "Date and time from which the codes can be redeemed, null for no lower bound",
        example: "2026-07-10T18:00:00.000Z"
    }),
    validTo: z.coerce.date().nullable().meta({
        description: "Date and time after which the codes can no longer be redeemed, null for no upper bound",
        example: "2026-07-20T23:59:59.000Z"
    }),
    active: z.boolean().meta({
        description: "Inactive campaigns reject the redemption of their codes"
    })
}

// type and value are immutable: they are set only on creation
const DiscountCampaignValue = {
    type: DiscountTypeEnum,
    value: z.number().positive().meta({
        description: "Discount amount in euros (FIXED) or percentage between 0 and 100 (PERCENT)",
        example: 20
    })
}

const CodesQuantitySchema = z.number().int().min(1).max(DISCOUNT_CODES_MAX_BATCH).meta({
    description: `Number of single-use codes to generate (1-${DISCOUNT_CODES_MAX_BATCH})`,
    example: 50
})

type ValidityRange = { validFrom?: Date | null, validTo?: Date | null }

const checkValidityRange = (data: ValidityRange, ctx: z.RefinementCtx) => {
    if (data.validFrom != null && data.validTo != null && data.validFrom >= data.validTo) {
        ctx.addIssue({
            code: "custom",
            message: "validFrom must be before validTo",
            path: ["validFrom"]
        })
    }
}

export const CreateDiscountCampaignSchema = z.object({
    ...DiscountCampaignBase,
    ...DiscountCampaignValue,
    description: DiscountCampaignBase.description.optional(),
    validFrom: DiscountCampaignBase.validFrom.optional(),
    validTo: DiscountCampaignBase.validTo.optional(),
    active: DiscountCampaignBase.active.default(true),
    codesQuantity: CodesQuantitySchema
}).superRefine((data, ctx) => {
    if (data.type === "PERCENT" && data.value > 100) {
        ctx.addIssue({
            code: "custom",
            message: "A PERCENT discount can't exceed 100",
            path: ["value"]
        })
    }
    checkValidityRange(data, ctx)
}).meta({
    id: "CreateDiscountCampaignRequest",
    description: "Payload required to create a new discount campaign together with its codes"
})

export const UpdateDiscountCampaignSchema = z.object({
    ...DiscountCampaignBase
}).superRefine(checkValidityRange).meta({
    id: "UpdateDiscountCampaignRequest",
    description: "Payload required to update a discount campaign, type and value can't be changed"
})

export const DiscountCampaignResponseSchema = z.object({
    id: z.cuid().meta({
        description: "Unique identifier of the campaign"
    }),
    ...DiscountCampaignBase,
    type: DiscountTypeEnum,
    value: decimalString("Discount amount in euros (FIXED) or percentage (PERCENT)"),
    createdAt: z.date().meta({
        description: "Campaign creation timestamp"
    }),
    updatedAt: z.date().meta({
        description: "Campaign last update timestamp"
    }),
    codesCount: z.number().int().meta({
        description: "Number of codes of the campaign",
        example: 50
    }),
    redeemedCount: z.number().int().meta({
        description: "Number of codes already redeemed on an order",
        example: 12
    })
}).meta({
    id: "DiscountCampaignResponse",
    description: "Discount campaign entity"
})

// Codes are compared case-insensitively by the DB collation: normalize them to uppercase
export const DiscountCodeSchema = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{4,32}$/).meta({
    description: "Single-use discount code, 4-32 characters among letters, digits and dashes",
    example: "SAGRA-7KQ2M9"
})

export const DiscountCodeParamSchema = z.object({
    code: DiscountCodeSchema
}).meta({
    id: "DiscountCodeParam",
    description: "Path parameter containing a discount code"
})

export const GenerateDiscountCodesSchema = z.object({
    quantity: CodesQuantitySchema
}).meta({
    id: "GenerateDiscountCodesRequest",
    description: "Payload required to generate the codes of a campaign"
})

export const GetDiscountCodesQuerySchema = z.object({
    redeemed: z.preprocess(
        (value) => value === undefined ? undefined : value === 'true',
        z.boolean().optional()
    ).meta({
        description: "Filter by redemption state, omit to get all the codes"
    })
}).meta({
    id: "GetDiscountCodesQuery",
    description: "Query parameters for retrieving the codes of a campaign"
})

export const DiscountCodeResponseSchema = z.object({
    code: DiscountCodeSchema,
    campaignId: z.cuid().meta({
        description: "Campaign the code belongs to"
    }),
    orderId: z.cuid().nullable().meta({
        description: "Order the code was redeemed on, null while unused"
    }),
    redeemAt: z.date().nullable().meta({
        description: "Redemption timestamp, null while unused"
    }),
    order: z.object({
        id: z.cuid().meta({ description: "Unique order identifier" }),
        displayCode: z.string().meta({ description: "Customer-facing display code", example: "A1B" }),
        // OrderStatus: not imported, order.schema already depends on this file
        status: z.string().meta({ description: "Current order status (OrderStatus)", example: "COMPLETED" }),
        ticketNumber: z.number().int().nullable().meta({ description: "Ticket number of the order" }),
        confirmedAt: z.date().nullable().meta({ description: "Timestamp when the order was confirmed" }),
        total: decimalString("Final total of the order").nullable()
    }).nullable().optional().meta({
        description: "Order the code was redeemed on, null while unused. Present only with include=orders"
    }),
    createdAt: z.date().meta({
        description: "Code creation timestamp"
    })
}).meta({
    id: "DiscountCodeResponse",
    description: "Single-use discount code"
})

// The code an order was confirmed with and the discount it gave
export const AppliedDiscountCodeSchema = z.object({
    code: DiscountCodeSchema,
    campaign: z.object({
        id: z.cuid().meta({
            description: "Campaign the code belongs to"
        }),
        name: DiscountCampaignBase.name,
        type: DiscountTypeEnum,
        value: decimalString("Discount amount in euros (FIXED) or percentage (PERCENT)")
    })
}).meta({
    id: "AppliedDiscountCode",
    description: "Discount code redeemed on an order, with its campaign"
})

// What the cash desk needs to show a valid code: the code and the discount it gives
export const ValidateDiscountCodeResponseSchema = z.object({
    code: DiscountCodeSchema,
    campaign: z.object({
        id: z.cuid().meta({
            description: "Campaign the code belongs to"
        }),
        name: DiscountCampaignBase.name,
        type: DiscountTypeEnum,
        value: decimalString("Discount amount in euros (FIXED) or percentage (PERCENT)"),
        validTo: DiscountCampaignBase.validTo
    })
}).meta({
    id: "ValidateDiscountCodeResponse",
    description: "A discount code that can be redeemed now, with its campaign"
})

export const DiscountCampaignWithCodesResponseSchema = DiscountCampaignResponseSchema.extend({
    codes: z.array(DiscountCodeResponseSchema).optional().meta({
        description: "Codes of the campaign, present on creation, on print and with include=codes or include=orders"
    })
}).meta({
    id: "DiscountCampaignWithCodesResponse",
    description: "Discount campaign entity with its codes"
})

export const GetDiscountCampaignQuerySchema = z.object({
    include: z.preprocess(
        (val) => {
            if (!val) return undefined;
            return Array.isArray(val) ? val : [val];
        },
        z.array(z.enum(["codes", "orders"])).optional().meta({
            description: "Relations to include: `codes`, `orders` (the codes with the order each one was redeemed on)"
        })
    ),
    valid: z.preprocess(
        (value) => value === 'true' ? true : value === 'false' ? false : value,
        z.boolean().optional()
    ).meta({
        description:
            "Filter the included codes: `true` only the ones that can be redeemed now (unused, campaign active and within its validity), " +
            "`false` only the others. Omit to get all the codes"
    })
}).meta({
    id: "GetDiscountCampaignQuery",
    description: "Query parameters for retrieving a discount campaign"
})

export const PrintDiscountCodesSchema = z.object({
    printerId: z.cuid().meta({
        description: "Printer the codes are printed on"
    })
}).meta({
    id: "PrintDiscountCodesRequest",
    description: "Payload required to print the codes of a campaign"
})

export type DiscountType = z.infer<typeof DiscountTypeEnum>
export type CreateDiscountCampaignInput = z.infer<typeof CreateDiscountCampaignSchema>
export type UpdateDiscountCampaignInput = z.infer<typeof UpdateDiscountCampaignSchema>
export type DiscountCampaignResponse = z.infer<typeof DiscountCampaignResponseSchema>
export type DiscountCodeParam = z.infer<typeof DiscountCodeParamSchema>
export type GenerateDiscountCodesInput = z.infer<typeof GenerateDiscountCodesSchema>
export type GetDiscountCodesQuery = z.infer<typeof GetDiscountCodesQuerySchema>
export type DiscountCodeResponse = z.infer<typeof DiscountCodeResponseSchema>
export type DiscountCampaignWithCodesResponse = z.infer<typeof DiscountCampaignWithCodesResponseSchema>
export type GetDiscountCampaignQuery = z.infer<typeof GetDiscountCampaignQuerySchema>
export type PrintDiscountCodesInput = z.infer<typeof PrintDiscountCodesSchema>
export type ValidateDiscountCodeResponse = z.infer<typeof ValidateDiscountCodeResponseSchema>
