// API cong khai cua feature gate (soat ve tai cong /gate/scanner)
export { GateScannerPage } from "./ui/gate-scanner-page";
export {
  BARCODE_DETECTOR_UNSUPPORTED_NOTICE,
  buildGateLookupPayload,
  buildGateScanPayload,
  classifyScanError,
  classifyScanSuccess,
  classifyScanVerdict,
  describeGateError,
  extractQrTokenFromInput,
  isValidEmailContact,
  isValidLast4Digits,
  isValidUuid,
  parseGateErrorCode,
  verdictHeadline,
} from "./domain/gate-rules";
export type {
  ScanFeedbackState,
  ScanHistoryEntry,
  ScanVerdict,
} from "./domain/gate-rules";
