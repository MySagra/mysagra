import { z } from "zod";
import { createModule, route, AUTH_RESPONSES } from "@/core/http";
import { authenticate } from "@/middlewares/authenticate";
import { apiLimiter } from "@/middlewares/rateLimiter.middleware";
import { ForbiddenError, BadRequestError } from "@/common/errors";
import { categoriesService } from "@/modules/categories/categories.service";
import {
    CategoryResponseSchema,
    CreateCategorySchema,
    UpdateCategorySchema,
    PatchCategorySchema,
    PatchCategoryFoodsSchema,
    FoodResponseSchema,
    ReorderCategoriesSchema,
    GetCategoriesQuerySchema,
    GetCategoryQuerySchema,
    cuidParamSchema,
} from "@mysagra/schemas";

export const categoriesModule = createModule({
    basePath: "/v1/categories",
    tags: ["Categories"],
    limiter: apiLimiter,
    commonResponses: AUTH_RESPONSES,
    routes: [
        route({
            method: "get",
            path: "",
            summary: "Get all categories",
            description:
                "Returns all categories with optional filtering by availability and optional inclusion of foods. " +
                "Query parameters: `available` (true/false), `include` (foods, foods.ingredients), `foodsAvailable` (true/false/all). " +
                "If `available=true` is specified the endpoint is public; otherwise admin authentication is required. " +
                "Also accessible via WEBAPP API key (`ms_wb_`).",
            security: [{ cookieAuth: [] }, { apiKeyAuth: [] }, {}],
            middlewares: [authenticate(["admin", "maintainer", "operator"], ["ms_wb_"])],
            query: GetCategoriesQuerySchema,
            responses: {
                200: { description: "List of categories", schema: z.array(CategoryResponseSchema) },
                403: { description: "Forbidden - API key can only access available categories with available foods" },
            },
            handler: async (req, res) => {
                const { available, foodsAvailable } = req.validated.query;
                if (req.apiKey && !req.user && (available !== true || foodsAvailable !== true)) {
                    throw new ForbiddenError("API key can only access available categories with available foods");
                }
                res.status(200).json(await categoriesService.getCategories(req.validated.query));
            },
        }),
        route({
            method: "get",
            path: "/{id}",
            summary: "Get category by ID",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin", "maintainer", "operator"])],
            params: cuidParamSchema,
            query: GetCategoryQuerySchema,
            responses: {
                200: { description: "Category found", schema: CategoryResponseSchema },
                404: { description: "Not Found - Category not found" },
            },
            handler: async (req, res) => {
                res.status(200).json(await categoriesService.getCategoryById(req.validated.params.id, req.validated.query));
            },
        }),
        route({
            method: "post",
            path: "",
            summary: "Create a new category",
            description:
                "Creates a new category. Can optionally associate with a station via `stationId` and a printer via `printerId`.",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin"])],
            body: CreateCategorySchema,
            responses: {
                201: { description: "Category created", schema: CategoryResponseSchema },
                400: { description: "Bad Request - Invalid input or validation error" },
            },
            handler: async (req, res) => {
                res.status(201).json(await categoriesService.createCategory(req.validated.body));
            },
        }),
        route({
            method: "put",
            path: "/order",
            summary: "Reorder categories",
            description:
                "Sets the display order of all categories atomically. `ids` must contain every category exactly once; " +
                "each category's `position` is set to its index in the array. Only `position` is changed.",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin", "maintainer"])],
            body: ReorderCategoriesSchema,
            responses: {
                200: { description: "Categories reordered", schema: z.array(CategoryResponseSchema) },
                400: { description: "Bad Request - Ids missing, duplicated or unknown" },
            },
            handler: async (req, res) => {
                res.status(200).json(await categoriesService.reorderCategories(req.validated.body));
            },
        }),
        route({
            method: "put",
            path: "/{id}",
            summary: "Update category by ID",
            description:
                "Updates a category. Changing `available` also updates all associated foods' availability. " +
                "Changing `printerId` (or setting it to null) propagates to all associated foods. " +
                "Unchanged values are not propagated, so foods keep their own availability and printer. " +
                "Can update station association via `stationId`.",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin", "maintainer"])],
            params: cuidParamSchema,
            body: UpdateCategorySchema,
            responses: {
                200: { description: "Category updated", schema: CategoryResponseSchema },
                404: { description: "Not Found - Category not found" },
                409: { description: "Conflict - Duplicate category name or constraint violation" },
            },
            handler: async (req, res) => {
                res.status(200).json(await categoriesService.updateCategory(req.validated.params.id, req.validated.body));
            },
        }),
        route({
            method: "patch",
            path: "/{id}",
            summary: "Partially update a category",
            description:
                "Partially updates a category. Changing `available` or `printerId` propagates to all associated foods; " +
                "unchanged values are not propagated. " +
                "Can update station association via `stationId`.",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin", "maintainer", "operator"])],
            params: cuidParamSchema,
            body: PatchCategorySchema,
            responses: {
                200: { description: "Category patched", schema: CategoryResponseSchema },
                404: { description: "Not Found - Category not found" },
            },
            handler: async (req, res) => {
                // Operators run the night: they may mark items sold out, nothing else
                if (req.user?.role === "operator" && Object.keys(req.validated.body).some((key) => key !== "available")) {
                    throw new ForbiddenError("Operators can only change availability");
                }
                res.status(200).json(await categoriesService.patchCategory(req.validated.params.id, req.validated.body));
            },
        }),
        route({
            method: "patch",
            path: "/{id}/foods",
            summary: "Update every food of a category",
            description:
                "Sets `separateTicket` on every food of the category. The category itself is not changed: " +
                "the flag lives on the foods, so single foods can still be changed afterwards. Returns the updated foods.",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin", "maintainer"])],
            params: cuidParamSchema,
            body: PatchCategoryFoodsSchema,
            responses: {
                200: { description: "Foods updated", schema: z.array(FoodResponseSchema) },
                404: { description: "Not Found - Category not found" },
            },
            handler: async (req, res) => {
                res.status(200).json(await categoriesService.patchCategoryFoods(req.validated.params.id, req.validated.body));
            },
        }),
        route({
            method: "patch",
            path: "/{id}/image",
            summary: "Upload category image",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin", "maintainer"]), ...categoriesService.imageService.upload()],
            params: cuidParamSchema,
            responses: {
                200: { description: "Image uploaded", schema: CategoryResponseSchema },
                400: { description: "Bad Request - No file provided for upload" },
                404: { description: "Not Found - Category not found" },
            },
            handler: async (req, res) => {
                if (!req.file) throw new BadRequestError("No file provided for upload");
                res.status(200).json(await categoriesService.uploadImage(req.validated.params.id, req.file));
            },
        }),
        route({
            method: "delete",
            path: "/{id}",
            summary: "Delete category by ID",
            security: [{ cookieAuth: [] }],
            middlewares: [authenticate(["admin"])],
            params: cuidParamSchema,
            responses: {
                204: { description: "Category deleted" },
                404: { description: "Not Found - Category not found" },
            },
            handler: async (req, res) => {
                await categoriesService.deleteCategory(req.validated.params.id);
                res.status(204).send();
            },
        }),
    ],
});
