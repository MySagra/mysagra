import { z } from 'zod'

export const BannerEnumSchema = z.enum(["EVENT", "SPONSOR", "FOOD"])

const BannerBaseSchema = z.object({
    label: z.string().max(100).meta({
        description: "Internal label used to identify the banner in the management panel",
        example: "Queen band event"
    }),
    type: z.string().transform(v => v.toUpperCase()).pipe(BannerEnumSchema).meta({
        description: "Determines whether the banner promotes a festival event, a sponsor or a food. Accepted values: EVENT, SPONSOR, FOOD",
        example: "EVENT"
    }),
    position: z.number().int().meta({
        description: "Display position/order priority",
        example: 1
    }),
    title: z.string().max(100).optional().nullable().meta({
        description: "Headline displayed on the banner card in the UI. Null if not provided",
        example: "Queen – A Night at the Opera"
    }),
    description: z.string().max(250).optional().nullable().meta({
        description: "Short body text displayed beneath the title on the banner card. Null if not provided",
        example: "The legendary Queen band performs their iconic album live on stage."
    }),
    website: z.url().optional().nullable().meta({
        description: "Official website URL shown as a link button on the banner. Null if not provided",
        example: "https://www.queenonline.com/"
    }),
    facebook: z.url().optional().nullable().meta({
        description: "Facebook page URL shown as a social link on the banner. Null if not provided",
        example: "https://www.facebook.com/Queen"
    }),
    instagram: z.url().optional().nullable().meta({
        description: "Instagram profile URL shown as a social link on the banner. Null if not provided",
        example: "https://www.instagram.com/officialqueenmusic/"
    }),
    telephone: z.string().regex(/^\+?[\d\s\-().]{6,20}$/).optional().nullable().meta({
        description: "Contact phone number, with or without country prefix. Null if not provided",
        example: "+39 02 1234567"
    }),
    foodId: z.cuid().optional().nullable().meta({
        description: "ID of the food promoted by the banner. Required when type is 'FOOD', must be null otherwise",
        example: "clxyz1234abcd5678efgh9012"
    }),
    color: z.string().transform(v => v.replace(/^#/, '')).pipe(z.hex()).optional().default("fecc01").meta({
        description: "Hex color code used for action buttons and accents on the banner card. Defaults to #fecc01",
        example: "#fecc01"
    }),
    startsAt: z.coerce.date().optional().nullable().meta({
        description: "Date and time of the event starts. Only relevant when type is 'event'. Null if not applicable",
        example: "2026-07-15T21:00:00.000Z"
    }),
    endsAt: z.coerce.date().optional().nullable().meta({
        description: "Date and time of the event ends. Only relevant when type is 'event'. Null if not applicable",
        example: "2026-07-15T23:00:00.000Z"
    }),
    visibleFrom: z.coerce.date().optional().default(() => new Date()).meta({
        description: "Date and time when webapp need to start to show the banner",
        example: "2026-07-15T23:00:00.000Z"
    })
})

export const BannerInputSchema = BannerBaseSchema.superRefine((data, ctx) => {
    const { startsAt, endsAt } = data
    const hasStart = startsAt != null
    const hasEnd = endsAt != null

    if (data.type === "EVENT") {
        if (!hasStart) {
            ctx.addIssue({
                code: "custom",
                message: "startsAt is required for EVENT type",
                path: ["startsAt"],
            })
        }
        if (!hasEnd) {
            ctx.addIssue({
                code: "custom",
                message: "endsAt is required for EVENT type",
                path: ["endsAt"],
            })
        }
    }

    if (data.type === "FOOD" && data.foodId == null) {
        ctx.addIssue({
            code: "custom",
            message: "foodId is required for FOOD type",
            path: ["foodId"],
        })
    }

    if (data.type !== "FOOD" && data.foodId != null) {
        ctx.addIssue({
            code: "custom",
            message: "foodId is allowed only for FOOD type",
            path: ["foodId"],
        })
    }

    if (data.type === "FOOD") {
        for (const field of ["website", "facebook", "instagram", "telephone"] as const) {
            if (data[field] != null) {
                ctx.addIssue({
                    code: "custom",
                    message: `${field} is not allowed for FOOD type`,
                    path: [field],
                })
            }
        }
    }

    if (hasStart && hasEnd && startsAt! >= endsAt!) {
        ctx.addIssue({
            code: "custom",
            message: "startsAt must be before endsAt",
            path: ["startsAt"],
        })
    }
})

export const BannerResponseSchema = BannerBaseSchema.extend({
    id: z.cuid().meta({
        description: "Unique identifier of the banner",
        example: "clxyz1234abcd5678efgh9012"
    }),
    image: z.string().nullable().meta({
        description: "ID of the uploaded image asset associated with the banner. Null if no image has been uploaded",
        example: "category-clxyz1234abcd5678efgh9012"
    })
})

export type BannerInput = z.infer<typeof BannerInputSchema>
export type BannerEnum = z.infer<typeof BannerEnumSchema>
export type BannerResponse = z.infer<typeof BannerResponseSchema>
