import { orders, transactions } from "../../../database/schema";
import type {
  PaymentOrder,
  PaymentTransaction,
} from "../domain/payment.models";

export function toOrder(row: typeof orders.$inferSelect): PaymentOrder {
  return {
    id: row.id,
    orderCode: row.orderCode,
    userId: row.userId,
    eventId: row.eventId,
    status: row.status,
    finalAmount: row.finalAmount,
    expiresAt: row.expiresAt,
  };
}

export function toTransaction(
  row: typeof transactions.$inferSelect,
): PaymentTransaction {
  return {
    id: row.id,
    orderId: row.orderId,
    transactionRef: row.transactionRef,
    status: row.status,
    amount: row.amount,
    provider: row.provider,
  };
}
