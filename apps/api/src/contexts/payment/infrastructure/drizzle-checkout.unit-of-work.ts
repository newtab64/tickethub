import { and, eq, sql } from "drizzle-orm";
import { PaymentProvider, TransactionStatus } from "@tickethub/shared";
import { db } from "../../../database/db";
import { orderItems, orders, transactions } from "../../../database/schema";
import { PaymentDomainError, paymentErrors } from "../domain/payment.errors";
import type { PendingVnpayTransaction } from "../domain/payment.models";
import type {
  CheckoutTransaction,
  CheckoutUnitOfWork,
} from "../domain/payment.ports";
import { toOrder } from "./payment-row";

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

class DrizzleCheckoutTransaction implements CheckoutTransaction {
  constructor(private readonly tx: DbTx) {}

  async lockOwnedOrder(userId: string, orderId: string) {
    const [order] = await this.tx
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
      .limit(1)
      .for("update");
    if (!order) return null;
    const [snapshot] = await this.tx
      .select({
        valid: sql<boolean>`coalesce(bool_and(
        ${orderItems.quantity} > 0 AND ${orderItems.unitPrice} >= 0 AND
        ${orderItems.unitPrice} * ${orderItems.quantity} = ${orderItems.subtotal}
      ), false) AND coalesce(sum(${orderItems.subtotal}), 0) = ${order.totalAmount}::numeric
        AND ${order.totalAmount}::numeric - ${order.discountAmount}::numeric = ${order.finalAmount}::numeric
        AND ${order.discountAmount}::numeric >= 0`,
      })
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));
    if (
      !snapshot?.valid ||
      (Number(order.discountAmount) > 0 && !order.voucherCode?.trim())
    )
      throw paymentErrors.amountMismatch();
    return toOrder(order);
  }

  async claimIdempotencyKey(key: string, orderId: string) {
    await this.tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
    );
    const [claimed] = await this.tx
      .select({ orderId: transactions.orderId })
      .from(transactions)
      .where(eq(transactions.idempotencyKey, key))
      .limit(1);
    if (claimed && claimed.orderId !== orderId)
      throw new PaymentDomainError(
        "CONFLICT",
        "Idempotency key belongs to another order",
      );
  }

  async lockVnpayTransaction(
    orderId: string,
  ): Promise<PendingVnpayTransaction | null> {
    const [row] = await this.tx
      .select({
        id: transactions.id,
        transactionRef: transactions.transactionRef,
        status: transactions.status,
        amount: transactions.amount,
        paymentUrl: sql<
          string | null
        >`${transactions.rawCallback}->>'checkoutUrl'`,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.orderId, orderId),
          eq(transactions.provider, PaymentProvider.VNPAY),
        ),
      )
      .limit(1)
      .for("update");
    return row ?? null;
  }

  async insertPendingTransaction(input: {
    orderId: string;
    transactionRef: string;
    amount: string;
    idempotencyKey: string;
    createDate: string;
    paymentUrl: string;
  }) {
    await this.tx.insert(transactions).values({
      rawCallback: {
        vnp_CreateDate: input.createDate,
        checkoutUrl: input.paymentUrl,
      },
      orderId: input.orderId,
      provider: PaymentProvider.VNPAY,
      transactionRef: input.transactionRef,
      amount: input.amount,
      status: TransactionStatus.PENDING,
      idempotencyKey: input.idempotencyKey,
    });
  }

  async updatePendingTransactionCheckout(input: {
    transactionId: string;
    createDate: string;
    paymentUrl: string;
  }) {
    await this.tx
      .update(transactions)
      .set({
        rawCallback: {
          vnp_CreateDate: input.createDate,
          checkoutUrl: input.paymentUrl,
        },
        updatedAt: new Date(),
      })
      .where(eq(transactions.id, input.transactionId));
  }
}

export class DrizzleCheckoutUnitOfWork implements CheckoutUnitOfWork {
  run<T>(work: (tx: CheckoutTransaction) => Promise<T>): Promise<T> {
    return db.transaction((tx) => work(new DrizzleCheckoutTransaction(tx)));
  }
}
