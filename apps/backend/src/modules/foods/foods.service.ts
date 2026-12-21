import { prisma, Prisma } from "@mysagra/database";
import {
    GetFoodsQuery,
    GetFoodQuery,
    CreateFoodInput,
    PatchFoodInput,
    UpdateFoodInput
} from "@mysagra/schemas";
import { EventsService } from "../events/events.service";
import { NotFoundError } from "@/common/errors";

const foodWithIngredientsInclude = {
    category: true,
    foodIngredients: {
        include: {
            ingredient: true,
        },
    },
} satisfies Prisma.FoodInclude

type FoodWithIngredients = Prisma.FoodGetPayload<{
    include: typeof foodWithIngredientsInclude;
}>;

class FoodsService {
    private event = EventsService.getInstance('cashier')

    public formatFoodResponse(food: FoodWithIngredients) {
        const { foodIngredients, ...restOfFood } = food;
        const ingredients = foodIngredients
            .map(fi => fi.ingredient)
            .filter(ingredient => ingredient != null);
        return {
            ...restOfFood,
            ingredients
        };
    }

    async getFoods(queryParams: GetFoodsQuery) {
        const whereClause: Prisma.FoodWhereInput = {}

        if (queryParams.available !== undefined) {
            whereClause.available = queryParams.available
        }

        if (queryParams.category) {
            whereClause.category = {
                name: {
                    in: queryParams.category
                }
            }
        }

        const foods = await prisma.food.findMany({
            where: whereClause,
            include: {
                category: true,
                ...(queryParams.include === 'ingredients' && {
                    foodIngredients: {
                        include: {
                            ingredient: true
                        }
                    }
                })
            }
        });

        if (queryParams.include === 'ingredients') {
            return foods.map(food => this.formatFoodResponse(food as FoodWithIngredients));
        }

        return foods;
    }

    async getFoodById(id: string, queryParams: GetFoodQuery) {
        const { include } = queryParams;
        const food = await prisma.food.findUnique({
            where: {
                id
            },
            include: {
                category: true,
                ...(include === 'ingredients' && {
                    foodIngredients: {
                        include: {
                            ingredient: true
                        }
                    }
                })
            }
        });

        if (!food) {
            throw new NotFoundError("Food not found");
        }

        if (include === 'ingredients') {
            return this.formatFoodResponse(food as FoodWithIngredients);
        }

        return food;
    }

    async createFood(food: CreateFoodInput) {
        const { ingredients, ...foodData } = food;

        const res = await prisma.$transaction(async (tx) => {
            const newFood = await prisma.food.create({
                data: {
                    ...foodData,
                    ...(ingredients && ingredients.length > 0 && {
                        foodIngredients: {
                            create: ingredients.map(ingredient => ({
                                ingredientId: ingredient.id
                            }))
                        }
                    })
                },
                include: {
                    category: true,
                    foodIngredients: {
                        include: {
                            ingredient: true
                        }
                    }
                }
            });

            let categoryUpdated = null;

            if (newFood.available === true) {
                const updateBatch = await tx.category.updateMany({
                    where: {
                        id: newFood.categoryId,
                        available: false
                    },
                    data: { available: true }
                });

                if (updateBatch.count > 0) {
                    categoryUpdated = {
                        id: newFood.categoryId,
                        available: true
                    };
                }
            }

            return { newFood, categoryUpdated };
        })

        const { newFood, categoryUpdated } = res;

        if (ingredients && ingredients.length > 0) {
            return this.formatFoodResponse(newFood);
        }

        if (categoryUpdated) {
            this.event.broadcastEvent(
                {
                    id: categoryUpdated.id,
                    available: categoryUpdated.available
                },
                "category-availability-changed"
            )
        }

        return newFood;
    }

    async updateFood(id: string, food: UpdateFoodInput) {
        // Delete existing ingredient relations outside transaction to avoid MariaDB conflicts
        await prisma.foodIngredient.deleteMany({
            where: {
                foodId: id
            }
        });

        const res = await prisma.$transaction(async (tx) => {
            // Update the food and create new relations
            const { categoryId, printerId, ingredients, ...foodData } = food;
            const updatedFood = await tx.food.update({
                where: {
                    id
                },
                data: {
                    ...foodData,
                    category: {
                        connect: {
                            id: categoryId
                        }
                    },
                    ...(printerId !== undefined && {
                        printer: printerId ? { connect: { id: printerId } } : { disconnect: true }
                    }),
                    ...(ingredients && ingredients.length > 0 && {
                        foodIngredients: {
                            create: ingredients.map(ingredient => ({
                                ingredientId: ingredient.id
                            }))
                        }
                    })
                },
                include: {
                    category: true,
                    foodIngredients: {
                        include: {
                            ingredient: true
                        }
                    }
                }
            });

            let categoryUpdated = null;

            if (updatedFood.available === true) {
                const updateBatch = await tx.category.updateMany({
                    where: {
                        id: updatedFood.categoryId,
                        available: false
                    },
                    data: { available: true }
                });

                if (updateBatch.count > 0) {
                    categoryUpdated = {
                        id: updatedFood.categoryId,
                        available: true
                    };
                }
            }

            return { updatedFood, categoryUpdated };
        })

        const { updatedFood, categoryUpdated } = res;

        if (food.ingredients && food.ingredients.length > 0) {
            return this.formatFoodResponse(updatedFood);
        }

        if (categoryUpdated) {
            this.event.broadcastEvent(
                {
                    id: categoryUpdated.id,
                    available: categoryUpdated.available
                },
                "category-availability-changed"
            )
        }

        // broadcast new available status
        this.event.broadcastEvent(
            {
                id: updatedFood.id,
                available: updatedFood.available
            },
            "food-availability-changed"
        )

        return updatedFood;
    }

    async patchFood(id: string, food: PatchFoodInput) {
        const res = await prisma.$transaction(async (tx) => {
            const patchedFood = await tx.food.update({
                where: {
                    id
                },
                data: {
                    printerId: food.printerId,
                    available: food.available,
                    separateTicket: food.separateTicket,
                }
            })

            let categoryUpdated = null;

            // the category availability follows the foods only when the availability is patched
            if (food.available === undefined) {
                return { patchedFood, categoryUpdated };
            }

            const hasDifferentAvailability = await tx.food.count({
                where: {
                    categoryId: patchedFood.categoryId,
                    available: { not: patchedFood.available },
                },
            });

            if (patchedFood.available || hasDifferentAvailability === 0) {
                const updateBatch = await tx.category.updateMany({
                    where: {
                        id: patchedFood.categoryId,
                        // only a real change counts, otherwise clients get a false category alert
                        available: { not: patchedFood.available }
                    },
                    data: { available: patchedFood.available }
                });

                if (updateBatch.count > 0) {
                    categoryUpdated = {
                        id: patchedFood.categoryId,
                        available: patchedFood.available
                    };
                }
            }

            return { patchedFood, categoryUpdated };
        })

        const { patchedFood, categoryUpdated } = res

        if (categoryUpdated) {
            this.event.broadcastEvent(
                {
                    id: categoryUpdated.id,
                    available: categoryUpdated.available
                },
                "category-availability-changed"
            )
        }

        if (food.available !== undefined) {
            this.event.broadcastEvent(
                {
                    id: patchedFood.id,
                    available: patchedFood.available
                },
                "food-availability-changed"
            )
        }

        return res.patchedFood;
    }

    async deleteFood(id: string) {
        return await prisma.food.delete({
            where: {
                id
            }
        })
    }
}

export const foodsService = new FoodsService();
