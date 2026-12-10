import { randomInt } from "node:crypto";
import { prisma, Prisma } from "@mysagra/database";
import {
    CreateDiscountCampaignInput,
    UpdateDiscountCampaignInput,
    GetDiscountCampaignQuery,
    PrintDiscountCodesInput,
} from "@mysagra/schemas";
import { BadRequestError, ConflictError, InternalServerError, NotFoundError } from "@/common/errors";
import { EventsService } from "../events/events.service";

// No 0/O and 1/I/L: the codes are read and typed by people
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const MAX_GENERATION_ATTEMPTS = 5;

// Formatted as XXXX-XXXX, drawn with a cryptographically secure generator so codes can't be guessed
function generateCode() {
    let code = "";
    for (let i = 0; i < CODE_LENGTH; i++) {
        code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    }
    return `${code.slice(0, CODE_LENGTH / 2)}-${code.slice(CODE_LENGTH / 2)}`;
}

// The order a code was redeemed on, as listed with the campaign codes
const codeOrderSelect = {
    id: true,
    displayCode: true,
    status: true,
    confirmedOrder: { select: { ticketNumber: true, confirmedAt: true, total: true } }
} satisfies Prisma.OrderSelect;

function toCodeOrder({ confirmedOrder, ...order }: Prisma.OrderGetPayload<{ select: typeof codeOrderSelect }>) {
    return {
        ...order,
        ticketNumber: confirmedOrder?.ticketNumber ?? null,
        confirmedAt: confirmedOrder?.confirmedAt ?? null,
        total: confirmedOrder?.total ?? null
    };
}

type CampaignValidity = Pick<Prisma.DiscountCampaignGetPayload<{}>, "active" | "validFrom" | "validTo">;

function isCampaignRedeemable({ active, validFrom, validTo }: CampaignValidity, now = new Date()) {
    return active && (!validFrom || now >= validFrom) && (!validTo || now <= validTo);
}

// Valid codes can be redeemed now: unused, of an active campaign within its validity range
function codeValidityWhere(campaign: CampaignValidity, valid?: boolean): Prisma.DiscountCodeWhereInput {
    if (valid === undefined) return {};
    if (!isCampaignRedeemable(campaign)) return valid ? { code: { in: [] } } : {};
    return { orderId: valid ? null : { not: null } };
}

class DiscountsService {
    private printerEvent = EventsService.getInstance('printer');

    // Codes are unique across all campaigns: duplicates are skipped and regenerated
    private async _generateCodes(tx: Prisma.TransactionClient, campaignId: string, quantity: number) {
        let missing = quantity;

        for (let attempt = 0; missing > 0; attempt++) {
            if (attempt === MAX_GENERATION_ATTEMPTS) {
                throw new InternalServerError("Unable to generate unique discount codes");
            }

            const codes = new Set<string>();
            while (codes.size < missing) codes.add(generateCode());

            const { count } = await tx.discountCode.createMany({
                data: [...codes].map(code => ({ code, campaignId })),
                skipDuplicates: true
            });
            missing -= count;
        }
    }

    // Adds the number of codes and of redeemed codes of each campaign
    private async _withCounts<T extends { id: string, _count: { codes: number } }>(campaigns: T[]) {
        const redeemed = await prisma.discountCode.groupBy({
            by: ["campaignId"],
            where: { campaignId: { in: campaigns.map(campaign => campaign.id) }, orderId: { not: null } },
            _count: { _all: true }
        });
        const redeemedByCampaign = new Map(redeemed.map(group => [group.campaignId, group._count._all]));

        return campaigns.map(({ _count, ...campaign }) => ({
            ...campaign,
            codesCount: _count.codes,
            redeemedCount: redeemedByCampaign.get(campaign.id) ?? 0
        }));
    }

    async getCampaigns() {
        const campaigns = await prisma.discountCampaign.findMany({
            orderBy: { createdAt: "desc" },
            include: { _count: { select: { codes: true } } }
        });

        return this._withCounts(campaigns);
    }

    async createCampaign({ codesQuantity, ...campaign }: CreateDiscountCampaignInput) {
        return await prisma.$transaction(async tx => {
            const createdCampaign = await tx.discountCampaign.create({ data: campaign });

            await this._generateCodes(tx, createdCampaign.id, codesQuantity);

            const codes = await tx.discountCode.findMany({
                where: { campaignId: createdCampaign.id },
                orderBy: { code: "asc" }
            });

            return { ...createdCampaign, codes, codesCount: codes.length, redeemedCount: 0 };
        });
    }

    async getCampaignById(id: string, queryParams?: GetDiscountCampaignQuery) {
        const withOrders = Boolean(queryParams?.include?.includes("orders"));
        const withCodes = withOrders || Boolean(queryParams?.include?.includes("codes"));

        const campaign = await prisma.discountCampaign.findUnique({
            where: { id },
            include: { _count: { select: { codes: true } } }
        });

        if (!campaign) {
            throw new NotFoundError("Discount campaign not found");
        }

        const [withCounts] = await this._withCounts([campaign]);
        if (!withCodes) return withCounts;

        // the order is loaded with the codes and kept only with include=orders
        const codes = await prisma.discountCode.findMany({
            where: { campaignId: id, ...codeValidityWhere(campaign, queryParams?.valid) },
            orderBy: { code: "asc" },
            include: { order: { select: codeOrderSelect } }
        });

        return {
            ...withCounts,
            codes: codes.map(({ order, ...code }) => ({
                ...code,
                ...(withOrders && { order: order ? toCodeOrder(order) : null })
            }))
        };
    }

    // type and value are not part of the input: they can't change after creation
    async updateCampaign(id: string, campaign: UpdateDiscountCampaignInput) {
        const updatedCampaign = await prisma.discountCampaign.update({
            where: { id },
            data: campaign,
            include: { _count: { select: { codes: true } } }
        });

        const [withCounts] = await this._withCounts([updatedCampaign]);
        return withCounts;
    }

    // The printer service prints one ticket per code of the campaign
    async printCodes(id: string, { printerId }: PrintDiscountCodesInput) {
        const printer = await prisma.printer.findUnique({
            where: { id: printerId },
            select: { id: true }
        });

        if (!printer) {
            throw new NotFoundError("Printer not found");
        }

        // only the codes that can still be redeemed are printed
        const campaign = await this.getCampaignById(id, { include: ["codes"], valid: true });

        this.printerEvent.broadcastEvent(
            {
                printerId: printer.id,
                campaign
            },
            "print-discount-codes"
        );

        return campaign;
    }

    // Read-only check for the cash desk: the code is claimed only when the order is confirmed
    async getValidCode(code: string) {
        const { campaign } = await this.validateCode(code);
        return {
            code,
            campaign: {
                id: campaign.id,
                name: campaign.name,
                type: campaign.type,
                value: campaign.value,
                validTo: campaign.validTo
            }
        };
    }

    // Returns the code with its campaign if it can be redeemed now, throws otherwise.
    // Pass the transaction client when validating as part of the redemption.
    async validateCode(code: string, tx: Prisma.TransactionClient = prisma) {
        const discount = await tx.discountCode.findUnique({
            where: { code },
            include: { campaign: true }
        });

        if (!discount) {
            throw new NotFoundError("Discount code not found");
        }

        if (discount.orderId) {
            throw new ConflictError("Discount code already redeemed");
        }

        const { campaign } = discount;
        if (!campaign.active) {
            throw new BadRequestError("Discount campaign is not active");
        }

        const now = new Date();
        if (campaign.validFrom && now < campaign.validFrom) {
            throw new BadRequestError("Discount code is not valid yet");
        }
        if (campaign.validTo && now > campaign.validTo) {
            throw new BadRequestError("Discount code has expired");
        }

        return discount;
    }

    // Links a validated code to the order. The conditional update makes concurrent redemptions
    // of the same code fail: only the first one finds it still unused.
    async claimCode(tx: Prisma.TransactionClient, code: string, orderId: string) {
        const { count } = await tx.discountCode.updateMany({
            where: { code, orderId: null },
            data: { orderId, redeemAt: new Date() }
        });

        if (count === 0) {
            throw new ConflictError("Discount code already redeemed");
        }
    }

    // Makes the code redeemed on the order usable again, if any
    async releaseCode(tx: Prisma.TransactionClient, orderId: string) {
        await tx.discountCode.updateMany({
            where: { orderId },
            data: { orderId: null, redeemAt: null }
        });
    }
}

export const discountsService = new DiscountsService();
