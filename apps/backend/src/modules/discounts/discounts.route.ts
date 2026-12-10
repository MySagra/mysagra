import { z } from "zod";
import { createModule, route, AUTH_RESPONSES } from "@/core/http";
import { authenticate } from "@/middlewares/authenticate";
import { apiLimiter } from "@/middlewares/rateLimiter.middleware";
import { discountsService } from "./discounts.service";
import {
    DiscountCampaignResponseSchema,
    DiscountCampaignWithCodesResponseSchema,
    CreateDiscountCampaignSchema,
    UpdateDiscountCampaignSchema,
    GetDiscountCampaignQuerySchema,
    PrintDiscountCodesSchema,
    DiscountCodeParamSchema,
    ValidateDiscountCodeResponseSchema,
    cuidParamSchema,
} from "@mysagra/schemas";

export const discountsModule = createModule({
    basePath: "/v1/discount-campaigns",
    tags: ["Discounts"],
    limiter: apiLimiter,
    commonResponses: AUTH_RESPONSES,
    routes: [
        route({
            method: "get",
            path: "",
            summary: "Get all discount campaigns",
            description: "Returns all the discount campaigns, newest first, with the number of codes and of redeemed codes.",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin"])],
            responses: {
                200: { description: "List of campaigns", schema: z.array(DiscountCampaignResponseSchema) },
            },
            handler: async (_req, res) => {
                res.status(200).json(await discountsService.getCampaigns());
            },
        }),
        route({
            method: "get",
            path: "/{id}",
            summary: "Get discount campaign by ID",
            description: "Returns a single discount campaign. Query parameters: `include` (codes) to also return its codes, `valid` (true/false) to return only the codes that can or can't be redeemed now.",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin"])],
            params: cuidParamSchema,
            query: GetDiscountCampaignQuerySchema,
            responses: {
                200: { description: "Campaign found", schema: DiscountCampaignWithCodesResponseSchema },
                404: { description: "Not Found - Campaign not found" },
            },
            handler: async (req, res) => {
                res.status(200).json(await discountsService.getCampaignById(req.validated.params.id, req.validated.query));
            },
        }),
        route({
            method: "post",
            path: "",
            summary: "Create a new discount campaign",
            description:
                "Creates a discount campaign and generates `codesQuantity` single-use codes for it. " +
                "`type` and `value` can't be changed afterwards. `active` defaults to true.",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin"])],
            body: CreateDiscountCampaignSchema,
            responses: {
                201: { description: "Campaign created with its codes", schema: DiscountCampaignWithCodesResponseSchema },
                400: { description: "Bad Request - Invalid input or validation error" },
            },
            handler: async (req, res) => {
                res.status(201).json(await discountsService.createCampaign(req.validated.body));
            },
        }),
        route({
            method: "put",
            path: "/{id}",
            summary: "Update discount campaign by ID",
            description: "Replaces the campaign's name, description, validity range and active state. `type` and `value` are immutable.",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin"])],
            params: cuidParamSchema,
            body: UpdateDiscountCampaignSchema,
            responses: {
                200: { description: "Campaign updated", schema: DiscountCampaignResponseSchema },
                400: { description: "Bad Request - Invalid input or validation error" },
                404: { description: "Not Found - Campaign not found" },
            },
            handler: async (req, res) => {
                res.status(200).json(await discountsService.updateCampaign(req.validated.params.id, req.validated.body));
            },
        }),
        route({
            method: "patch",
            path: "/{id}/print",
            summary: "Print discount campaign codes",
            description:
                "Sends the campaign with its valid codes (unused, campaign active and within its validity) to the printer service, which prints one ticket per code " +
                "on the printer `printerId`. Returns the printed campaign.",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin"])],
            params: cuidParamSchema,
            body: PrintDiscountCodesSchema,
            responses: {
                200: { description: "Print triggered", schema: DiscountCampaignWithCodesResponseSchema },
                400: { description: "Bad Request - Invalid input or validation error" },
                404: { description: "Not Found - Campaign or printer not found" },
            },
            handler: async (req, res) => {
                res.status(200).json(await discountsService.printCodes(req.validated.params.id, req.validated.body));
            },
        }),
    ],
});

export const discountCodesModule = createModule({
    basePath: "/v1/discount-codes",
    tags: ["Discounts"],
    limiter: apiLimiter,
    commonResponses: AUTH_RESPONSES,
    routes: [
        route({
            method: "get",
            path: "/{code}/validate",
            summary: "Validate a discount code",
            description:
                "Checks that the code exists, is not redeemed yet and that its campaign is active and within its validity. " +
                "Returns the code with the discount it gives. Nothing is redeemed: the code is claimed only when the order is confirmed " +
                "with `discountCode`, and checked again then.",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin", "maintainer", "operator"])],
            params: DiscountCodeParamSchema,
            responses: {
                200: { description: "Code valid", schema: ValidateDiscountCodeResponseSchema },
                400: { description: "Bad Request - Campaign not active, code not valid yet or expired" },
                404: { description: "Not Found - Code not found" },
                409: { description: "Conflict - Code already redeemed" },
            },
            handler: async (req, res) => {
                res.status(200).json(await discountsService.getValidCode(req.validated.params.code));
            },
        }),
    ],
});
