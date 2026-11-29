// API cong khai cua feature booking (chi phan client; proxy may chu o ./server)
export {
  calculateOrderSubtotal,
  computeRemainingSeconds,
  getHoldErrorInfo,
  isValidTicketQuantity,
  isZoneAvailable,
  formatCountdown,
  insufficientTicketsMessage,
  nowMs,
  parseHoldSession,
} from "./domain/booking-rules";
export type { HoldErrorInfo } from "./domain/booking-rules";
export { formatVndEmail, renderTicketEmailHtml } from "./domain/ticket-email";
export type { TicketEmailData } from "./domain/ticket-email";
export { BookingPage } from "./ui/booking-page";
export { default as BuyerOrderDetailPage } from "./ui/buyer-order-detail-page";
export { default as BuyerOrdersPage } from "./ui/buyer-orders-page";
