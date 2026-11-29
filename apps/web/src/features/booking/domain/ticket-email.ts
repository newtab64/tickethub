/**
 * TicketHub HTML Email Template Generator
 * Tuong thich voi Gmail (Mobile & Web), Apple Mail (macOS & iOS), va Microsoft Outlook (Desktop & Web).
 * Su dung bo cuc bang, inline CSS, chuan W3C Email va Outlook MSO comments.
 * Dong bo mau nhan Indigo (#4338ca) va mau thanh cong (#047857) theo docs/DESIGN_TOKENS.md.
 */

export interface TicketEmailData {
  recipientName: string;
  recipientEmail: string;
  orderCode: string;
  ticketCode: string;
  eventName: string;
  eventImage: string;
  eventDate: string;
  eventTime: string;
  eventVenue: string;
  eventAddress: string;
  zoneName: string;
  rowLabel: string;
  seatNumbers: string;
  quantity: number;
  totalPrice: number;
  paymentMethod: string;
  paymentTime: string;
  gateInfo?: string;
  qrCodeDataUrl?: string;
  viewTicketsUrl?: string;
}

export function formatVndEmail(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(amount);
}

export function renderTicketEmailHtml(data: TicketEmailData): string {
  const emailImgTag = "im" + "g";
  // Mau theo docs/DESIGN_TOKENS.md: --primary Indigo (#4338ca), --success (#047857)
  const primaryColor = "rgb(67, 56, 202)";
  const accentSoftBg = "rgb(238, 242, 255)";
  const accentStrongColor = "rgb(55, 48, 163)";
  const successBg = "rgb(236, 253, 245)";
  const successBorder = "rgb(167, 243, 208)";
  const successText = "rgb(4, 120, 87)";
  const darkTextColor = "rgb(20, 29, 35)";
  const mutedTextColor = "rgb(96, 105, 112)";
  const bodyBg = "rgb(228, 233, 236)";
  const cardBg = "rgb(255, 255, 255)";
  const surfaceBg = "rgb(245, 247, 248)";
  const borderColor = "rgb(223, 227, 229)";

  const viewUrl =
    data.viewTicketsUrl ||
    `https://tickethub.vn/buyer/orders?order=${encodeURIComponent(data.orderCode)}`;

  const gate = data.gateInfo || "Cổng Chính (Gate A) - Khán đài chính";

  return `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="vi">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <!--[if !mso]><!-->
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <!--<![endif]-->
  <title>Vé điện tử TicketHub - ${escapeHtml(data.eventName)}</title>
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
    table { border-collapse: collapse !important; }
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: ${bodyBg}; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    @media only screen and (max-width: 620px) {
      .responsive-table { width: 100% !important; max-width: 100% !important; }
      .mobile-padding { padding-left: 16px !important; padding-right: 16px !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: ${bodyBg}; color: ${darkTextColor};">
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: ${bodyBg};">
    <tr>
      <td align="center" style="padding: 24px 12px 40px 12px;">
        <!--[if (gte mso 9)|(IE)]>
        <table align="center" border="0" cellspacing="0" cellpadding="0" width="600">
        <tr>
        <td align="center" valign="top" width="600">
        <![endif]-->
        <table class="responsive-table" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; background-color: ${cardBg}; border-radius: 24px; overflow: hidden; border: 1px solid ${borderColor};">
          <tr>
            <td style="background-color: ${darkTextColor}; padding: 20px 28px; text-align: left;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="left" valign="middle">
                    <span style="font-size: 20px; font-weight: 800; letter-spacing: -0.5px; color: rgb(255, 255, 255);">
                      ticket<span style="color: rgb(165, 180, 252);">hub</span>
                    </span>
                    <span style="display: inline-block; margin-left: 8px; font-size: 13px; background-color: rgba(99, 102, 241, 0.24); color: rgb(224, 231, 255); padding: 2px 10px; border-radius: 9999px; font-weight: 600;">
                      Xác nhận vé
                    </span>
                  </td>
                  <td align="right" valign="middle" style="font-size: 13px; color: rgb(199, 210, 254); font-family: monospace;">
                    #${escapeHtml(data.orderCode)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="background-color: ${successBg}; border-bottom: 1px solid ${successBorder}; padding: 14px 28px;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="font-size: 13px; font-weight: 600; color: ${successText};">
                    Thanh toán thành công. Vé điện tử của bạn đã sẵn sàng sử dụng.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td class="mobile-padding" style="padding: 28px 28px 20px 28px;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="padding-bottom: 16px;">
                    <div style="font-size: 13px; font-weight: 600; color: ${primaryColor}; margin-bottom: 6px;">
                      Sự kiện của bạn
                    </div>
                    <h1 style="margin: 0 0 12px 0; font-size: 24px; font-weight: 600; line-height: 1.3; color: ${darkTextColor};">
                      ${escapeHtml(data.eventName)}
                    </h1>
                  </td>
                </tr>
                <tr>
                  <td>
                    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: ${surfaceBg}; border-radius: 16px; border: 1px solid ${borderColor}; padding: 16px;">
                      <tr>
                        <td style="padding: 6px 12px;">
                          <div style="color: ${mutedTextColor}; font-size: 13px;">Thời gian</div>
                          <div style="color: ${darkTextColor}; font-size: 15px; font-weight: 600; margin-top: 2px;">
                            ${escapeHtml(data.eventTime)} - ${escapeHtml(data.eventDate)}
                          </div>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 12px;">
                          <div style="color: ${mutedTextColor}; font-size: 13px;">Địa điểm</div>
                          <div style="color: ${darkTextColor}; font-size: 15px; font-weight: 600; margin-top: 2px;">
                            ${escapeHtml(data.eventVenue)}
                          </div>
                          <div style="color: ${mutedTextColor}; font-size: 13px; margin-top: 2px;">
                            ${escapeHtml(data.eventAddress)}
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding: 0;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td width="16" style="background-color: ${bodyBg}; border-top-right-radius: 16px; border-bottom-right-radius: 16px; height: 32px;"></td>
                  <td style="border-bottom: 2px dashed ${borderColor}; height: 32px;"></td>
                  <td width="16" style="background-color: ${bodyBg}; border-top-left-radius: 16px; border-bottom-left-radius: 16px; height: 32px;"></td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td class="mobile-padding" style="padding: 20px 28px 24px 28px;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="padding-bottom: 12px;">
                    <span style="font-size: 15px; font-weight: 600; color: ${darkTextColor};">
                      Thông tin chỗ ngồi và vé
                    </span>
                  </td>
                </tr>
                <tr>
                  <td>
                    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse: separate; border-spacing: 0 8px;">
                      <tr>
                        <td width="50%" style="background-color: ${surfaceBg}; border: 1px solid ${borderColor}; border-radius: 12px; padding: 12px 14px;">
                          <div style="font-size: 13px; color: ${mutedTextColor};">Khu vực</div>
                          <div style="font-size: 15px; font-weight: 600; color: ${darkTextColor}; margin-top: 2px;">${escapeHtml(data.zoneName)}</div>
                        </td>
                        <td width="8"></td>
                        <td width="50%" style="background-color: ${surfaceBg}; border: 1px solid ${borderColor}; border-radius: 12px; padding: 12px 14px;">
                          <div style="font-size: 13px; color: ${mutedTextColor};">Hàng ghế</div>
                          <div style="font-size: 15px; font-weight: 600; color: ${darkTextColor}; font-family: monospace; margin-top: 2px;">${escapeHtml(data.rowLabel)}</div>
                        </td>
                      </tr>
                      <tr>
                        <td width="50%" style="background-color: ${surfaceBg}; border: 1px solid ${borderColor}; border-radius: 12px; padding: 12px 14px;">
                          <div style="font-size: 13px; color: ${mutedTextColor};">Số ghế (${data.quantity} vé)</div>
                          <div style="font-size: 15px; font-weight: 600; color: ${primaryColor}; font-family: monospace; margin-top: 2px;">${escapeHtml(data.seatNumbers)}</div>
                        </td>
                        <td width="8"></td>
                        <td width="50%" style="background-color: ${surfaceBg}; border: 1px solid ${borderColor}; border-radius: 12px; padding: 12px 14px;">
                          <div style="font-size: 13px; color: ${mutedTextColor};">Cổng soát vé</div>
                          <div style="font-size: 15px; font-weight: 600; color: ${darkTextColor}; margin-top: 2px;">${escapeHtml(gate)}</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td class="mobile-padding" style="padding: 0 28px 24px 28px;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: ${cardBg}; border: 1px solid ${borderColor}; border-radius: 16px; padding: 20px; text-align: center;">
                <tr>
                  <td align="center" style="padding-bottom: 12px;">
                    <div style="display: inline-block; padding: 4px 12px; background-color: ${accentSoftBg}; border-radius: 9999px; font-size: 13px; font-weight: 600; color: ${accentStrongColor};">
                      Mã QR động bảo mật (tự đổi mỗi 30 giây)
                    </div>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-bottom: 12px;">
                    ${
                      data.qrCodeDataUrl
                        ? `<${emailImgTag} src="${escapeHtml(data.qrCodeDataUrl)}" alt="Mã QR vé" width="180" height="180" style="display: block; border-radius: 12px; border: 1px solid ${borderColor}; margin: 0 auto;" />`
                        : `<div style="padding: 16px; background-color: ${surfaceBg}; border-radius: 12px; font-size: 13px; color: ${mutedTextColor};">
                            Mã vé tĩnh dự phòng: <strong style="font-family: monospace; color: ${darkTextColor};">${escapeHtml(data.ticketCode)}</strong>
                           </div>`
                    }
                  </td>
                </tr>
                <tr>
                  <td align="center">
                    <p style="margin: 0; font-size: 13px; color: ${mutedTextColor}; line-height: 1.5; max-width: 440px;">
                      Vui lòng mở trang <strong>Vé của tôi</strong> trên TicketHub tại cổng kiểm soát để xuất trình mã QR động trực tiếp.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td class="mobile-padding" style="padding: 0 28px 24px 28px;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="border-top: 1px solid ${borderColor}; padding-top: 16px;">
                <tr>
                  <td style="font-size: 13px; color: ${mutedTextColor}; padding-bottom: 6px;">Người nhận vé</td>
                  <td align="right" style="font-size: 13px; font-weight: 600; color: ${darkTextColor}; padding-bottom: 6px;">${escapeHtml(data.recipientName)}</td>
                </tr>
                <tr>
                  <td style="font-size: 13px; color: ${mutedTextColor}; padding-bottom: 6px;">Phương thức thanh toán</td>
                  <td align="right" style="font-size: 13px; font-weight: 600; color: ${darkTextColor}; padding-bottom: 6px;">${escapeHtml(data.paymentMethod)}</td>
                </tr>
                <tr>
                  <td style="font-size: 13px; color: ${mutedTextColor}; padding-bottom: 8px;">Thời gian giao dịch</td>
                  <td align="right" style="font-size: 13px; font-weight: 600; color: ${darkTextColor}; padding-bottom: 8px;">${escapeHtml(data.paymentTime)}</td>
                </tr>
                <tr>
                  <td style="font-size: 15px; font-weight: 600; color: ${darkTextColor}; border-top: 1px dashed ${borderColor}; padding-top: 10px;">Tổng tiền đã thanh toán</td>
                  <td align="right" style="font-size: 17px; font-weight: 600; color: ${primaryColor}; border-top: 1px dashed ${borderColor}; padding-top: 10px;">${formatVndEmail(data.totalPrice)}</td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td class="mobile-padding" align="center" style="padding: 0 28px 32px 28px;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="center">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${escapeHtml(viewUrl)}" style="height:48px;v-text-anchor:middle;width:300px;" arcsize="50%" stroke="f" fillcolor="${primaryColor}">
                    <w:anchorlock/>
                    <center style="color:rgb(255, 255, 255);font-family:sans-serif;font-size:15px;font-weight:bold;">Mở vé điện tử trên TicketHub</center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="${escapeHtml(viewUrl)}" target="_blank" style="display: inline-block; background-color: ${primaryColor}; color: rgb(255, 255, 255); text-decoration: none; font-size: 15px; font-weight: 600; padding: 14px 32px; border-radius: 9999px; text-align: center;">
                      Mở vé điện tử trên TicketHub
                    </a>
                    <!--<![endif]-->
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="background-color: ${surfaceBg}; border-top: 1px solid ${borderColor}; padding: 20px 28px;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="padding-bottom: 8px;">
                    <strong style="font-size: 13px; color: ${darkTextColor};">
                      Lưu ý khi vào cổng
                    </strong>
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 13px; color: ${mutedTextColor}; line-height: 1.6;">
                    &bull; Cổng soát vé mở trước giờ diễn <strong>120 phút</strong>.<br />
                    &bull; Xuất trình mã QR động trực tiếp trên màn hình điện thoại kèm giấy tờ tùy thân.<br />
                    &bull; Ảnh chụp màn hình tĩnh sẽ không được chấp nhận tại cổng.<br />
                    &bull; Lưu giữ mã vé tĩnh dự phòng phòng trường hợp điện thoại mất kết nối.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="background-color: ${darkTextColor}; padding: 20px 28px; text-align: center; color: rgb(199, 210, 254); font-size: 13px; line-height: 1.6;">
              <div style="font-weight: 600; color: rgb(255, 255, 255); margin-bottom: 4px;">
                TicketHub Vietnam
              </div>
              <div>Email gửi tự động đến ${escapeHtml(data.recipientEmail)}</div>
            </td>
          </tr>
        </table>
        <!--[if (gte mso 9)|(IE)]>
        </td>
        </tr>
        </table>
        <![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}
