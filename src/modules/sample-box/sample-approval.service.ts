import { z } from 'zod';
import { SampleApprovalStatus } from '@prisma/client';
import { randomBytes } from 'crypto';
import { prisma } from '@/lib/prisma';
import { DomainRuleError, NotFoundError } from '@/lib/api/errors';

export const RequestSampleApprovalSchema = z.object({
  colourSwatchId: z.string().uuid(),
  sampleBoxOrderId: z.string().uuid().optional(),
  expiresInDays: z.number().int().min(1).max(365).default(90),
});

export const ResolveSampleApprovalSchema = z.object({
  approvalId: z.string().uuid(),
  decision: z.enum(['APPROVE', 'REJECT']),
  rejectedReason: z.string().max(500).optional(),
});

export class SampleApprovalService {
  /**
   * BR-MAT-002: a swatch/finish must be explicitly approved before production for
   * the non-stock/imported finish path. This records the request and mints a token
   * that the customer can use to approve from a link.
   */
  public static async request(rawInput: z.infer<typeof RequestSampleApprovalSchema>) {
    const input = RequestSampleApprovalSchema.parse(rawInput);

    const swatch = await prisma.colourSwatch.findUnique({
      where: { id: input.colourSwatchId },
      select: { id: true, isActive: true },
    });
    if (!swatch || !swatch.isActive) {
      throw new NotFoundError('Colour swatch not found', 'COLOUR_SWATCH_NOT_FOUND');
    }

    if (input.sampleBoxOrderId) {
      const box = await prisma.materialSampleBoxOrder.findUnique({
        where: { id: input.sampleBoxOrderId },
        select: { id: true, userId: true },
      });
      if (!box) {
        throw new NotFoundError('Sample box order not found', 'SAMPLE_BOX_NOT_FOUND');
      }
    }

    const expiresAt = new Date(Date.now() + input.expiresInDays * 86400000);
    const approvalToken = randomBytes(24).toString('hex');

    // If there's an existing active approval for the same customer+swatch, reuse it.
    const existing = input.sampleBoxOrderId
      ? await prisma.sampleApproval.findFirst({
          where: {
            colourSwatchId: input.colourSwatchId,
            sampleBoxOrderId: input.sampleBoxOrderId,
            status: { in: ['REQUESTED', 'SAMPLE_DISPATCHED'] },
          },
        })
      : null;

    if (existing) {
      return {
        approvalId: existing.id,
        status: existing.status,
        approvalToken: existing.approvalToken,
        expiresAt: existing.expiresAt,
        reused: true,
      };
    }

    // sampleBoxOrder.userId is the customer; we need it for customerId FK.
    let customerId: string | null = null;
    if (input.sampleBoxOrderId) {
      const box = await prisma.materialSampleBoxOrder.findUnique({
        where: { id: input.sampleBoxOrderId },
        select: { userId: true },
      });
      customerId = box?.userId ?? null;
    }

    if (!customerId) {
      throw new DomainRuleError(
        'SAMPLE_APPROVAL_CUSTOMER_REQUIRED',
        'Sample approval requires a sampleBoxOrderId so the customer can be identified (BR-MAT-002)',
        undefined,
        422
      );
    }

    const record = await prisma.sampleApproval.create({
      data: {
        customerId,
        colourSwatchId: input.colourSwatchId,
        sampleBoxOrderId: input.sampleBoxOrderId ?? null,
        status: 'SAMPLE_DISPATCHED',
        approvalToken,
        expiresAt,
      },
    });

    return {
      approvalId: record.id,
      status: record.status,
      approvalToken: record.approvalToken,
      expiresAt: record.expiresAt,
      reused: false,
    };
  }

  public static async resolve(rawInput: z.infer<typeof ResolveSampleApprovalSchema>) {
    const input = ResolveSampleApprovalSchema.parse(rawInput);

    const record = await prisma.sampleApproval.findUnique({
      where: { id: input.approvalId },
    });
    if (!record) {
      throw new NotFoundError('Sample approval not found', 'SAMPLE_APPROVAL_NOT_FOUND');
    }

    if (record.status === 'CUSTOMER_APPROVED' || record.status === 'CUSTOMER_REJECTED') {
      throw new DomainRuleError(
        'SAMPLE_APPROVAL_FINALISED',
        `Sample approval is already ${record.status}`,
        undefined,
        409
      );
    }

    if (record.expiresAt && record.expiresAt.getTime() < Date.now()) {
      await prisma.sampleApproval.update({
        where: { id: record.id },
        data: { status: 'EXPIRED' },
      });
      throw new DomainRuleError(
        'SAMPLE_APPROVAL_EXPIRED',
        'Sample approval token has expired (BR-MAT-002)',
        undefined,
        409
      );
    }

    if (input.decision === 'REJECT' && !input.rejectedReason) {
      throw new DomainRuleError(
        'SAMPLE_APPROVAL_REASON_REQUIRED',
        'A rejection reason is required',
        undefined,
        422
      );
    }

    const nextStatus: SampleApprovalStatus =
      input.decision === 'APPROVE' ? 'CUSTOMER_APPROVED' : 'CUSTOMER_REJECTED';

    const updated = await prisma.sampleApproval.update({
      where: { id: record.id },
      data: {
        status: nextStatus,
        approvedAt: nextStatus === 'CUSTOMER_APPROVED' ? new Date() : null,
        rejectedReason: input.decision === 'REJECT' ? input.rejectedReason ?? null : null,
      },
    });

    return {
      approvalId: updated.id,
      status: updated.status,
      approvedAt: updated.approvedAt,
    };
  }
}
