import { and, eq, sql } from "drizzle-orm";
import { PaymentProvider } from "@tickethub/shared";
import { db } from "../../../database/db";
import { orderItems, orders, transactions } from "../../../database/schema";
import type { SettlementImpact } from "../domain/payment.models";
import type { PaymentQueryPort } from "../domain/payment.ports";
import { toOrder, toTransaction } from "./payment-row";

export class DrizzlePaymentQuery implements PaymentQueryPort {
  async findVnpayTransactionByRef(transactionRef: string) {
    const row = await db.query.transactions.findFirst({
      where: and(
        eq(transactions.transactionRef, transactionRef),
        eq(transactions.provider, PaymentProvider.VNPAY),
      ),
    });
    return row ? toTransaction(row) : null;
  }

  async findTransactionByRef(transactionRef: string) {
    const [row] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.transactionRef, transactionRef))
      .limit(1);
    return row ? toTransaction(row) : null;
  }

  async findOwnedPayment(
    userId: string,
    filter: { orderId: string } | { transactionRef: string },
  ) {
    const [found, duplicate] = await db
      .select({
        orderId: orders.id,
        orderCode: orders.orderCode,
        orderStatus: orders.status,
        transactionStatus: transactions.status,
        transactionRef: transactions.transactionRef,
        createDate: sql<
          string | null
        >`${transactions.rawCallback}->>'vnp_CreateDate'`,
      })
      .from(transactions)
      .innerJoin(orders, eq(orders.id, transactions.orderId))
      .where(
        and(
          eq(orders.userId, userId),
          eq(transactions.provider, PaymentProvider.VNPAY),
          "orderId" in filter
            ? eq(orders.id, filter.orderId)
            : eq(transactions.transactionRef, filter.transactionRef),
        ),
      )
      .limit(2);
    return duplicate ? null : (found ?? null);
  }

  async findOrder(orderId: string) {
    const [row] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    return row ? toOrder(row) : null;
  }

  async findSettlementImpact(
    orderId: string,
  ): Promise<SettlementImpact | null> {
    const [order] = await db
      .select({ eventId: orders.eventId })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    if (!order) return null;

    const rows = await db
      .select({ seatId: orderItems.seatId })
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId));
    return {
      eventId: order.eventId,
      seatIds: rows
        .map((r) => r.seatId)
        .filter((id): id is string => id !== null && id !== undefined),
    };
  }
}
