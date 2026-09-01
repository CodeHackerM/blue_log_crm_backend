const PDFDocument = require('pdfkit');

/*
  Builds the invoice PDF for a single Payment.

  Every payment recorded in Manage Payment gets one of these - the advance,
  each milestone, the balance. The document is generated on demand from the
  stored payment, so re-downloading it months later produces the same paper.

  Layout is plain A4: header band, bill-to / invoice meta, one line item,
  totals, then how the money arrived.
*/

const PAGE_MARGIN = 42;
const INK = '#16203a';
const BODY = '#3f4a63';
const MUTED = '#7b869e';
const LINE = '#e3e8f0';
const ACCENT = '#1e3a8a';
const SOFT = '#f7f9fc';

/*
  pdfkit's built-in Helvetica is WinAnsi-encoded and has no rupee glyph -
  U+20B9 silently renders as a superscript one. "Rs." is the standard
  fallback on Indian invoices and needs no embedded font file.
*/
const RUPEE = 'Rs.';

const formatMoney = (value) => {
  const n = Number(value) || 0;
  // en-IN grouping, always two decimals - invoices should not round visibly
  return `${RUPEE} ${n.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDate = (value) => {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

/* ── Amount in words, Indian numbering (lakh / crore) ── */
const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen',
  'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const twoDigits = (n) => {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return TENS[t] + (o ? ` ${ONES[o]}` : '');
};

const threeDigits = (n) => {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  const parts = [];
  if (h) parts.push(`${ONES[h]} Hundred`);
  if (rest) parts.push(twoDigits(rest));
  return parts.join(' ');
};

const amountInWords = (value) => {
  const total = Math.round((Number(value) || 0) * 100);
  const rupees = Math.floor(total / 100);
  const paise = total % 100;

  if (rupees === 0 && paise === 0) return 'Zero Rupees Only';

  const chunks = [
    { div: 10000000, label: 'Crore' },
    { div: 100000, label: 'Lakh' },
    { div: 1000, label: 'Thousand' },
  ];

  let remaining = rupees;
  const words = [];
  chunks.forEach(({ div, label }) => {
    const count = Math.floor(remaining / div);
    if (count > 0) {
      words.push(`${threeDigits(count)} ${label}`);
      remaining %= div;
    }
  });
  if (remaining > 0) words.push(threeDigits(remaining));

  let out = words.length ? `${words.join(' ')} Rupees` : '';
  if (paise > 0) {
    out = out ? `${out} and ${twoDigits(paise)} Paise` : `${twoDigits(paise)} Paise`;
  }
  return `${out} Only`;
};

/*
  Cloudinary hosts the brand logo, so it has to be fetched. A slow or dead
  image must never stop an invoice being issued - on any failure we simply
  draw the wordmark instead.
*/
/*
  Uploaded logos are far larger than the 58pt they are drawn at - the current
  one is 1254x1254, which pdfkit embeds whole. Ask Cloudinary for a delivery
  size that matches; other hosts are fetched as-is.
*/
const thumbnailUrl = (url) => {
  const CLOUDINARY = /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/i;
  const match = url.match(CLOUDINARY);
  if (!match) return url;
  if (/^[a-z]_[^/]+\//i.test(match[2])) return url;
  return `${match[1]}w_240,c_limit,q_auto,f_png/${match[2]}`;
};

const fetchLogo = async (url) => {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(thumbnailUrl(url), { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const type = res.headers.get('content-type') || '';
    // pdfkit only understands PNG and JPEG
    if (!/png|jpe?g/i.test(type)) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch (error) {
    return null;
  }
};

/**
 * Stream an invoice PDF for one payment.
 *
 * @param {Object} payment  Payment document
 * @param {Object} company  Settings document (may be null)
 * @param {Stream} stream   Writable destination (usually the HTTP response)
 * @param {Object} ledger   { paidBefore } - what the customer had already paid
 *                          on this project before this invoice was raised
 */
const buildInvoicePdf = async (payment, company, stream, ledger = {}) => {
  const doc = new PDFDocument({ size: 'A4', margin: PAGE_MARGIN });
  doc.pipe(stream);

  const pageWidth = doc.page.width;
  const contentWidth = pageWidth - PAGE_MARGIN * 2;
  const right = PAGE_MARGIN + contentWidth;

  const provider = company || {};
  const logo = await fetchLogo(provider.logo);

  /* ── Header band ──
     Reserve the right-hand block first; the provider details take what is
     left, so a long registered address wraps in its own column instead of
     running under "TAX INVOICE". The band grows to fit the wrapping.
  */
  // measured, so the title can never wrap onto the invoice number below it
  const DOC_TITLE = 'TAX INVOICE';
  const TITLE_SIZE = 22;
  doc.font('Helvetica-Bold').fontSize(TITLE_SIZE);
  const RIGHT_BLOCK = Math.ceil(doc.widthOfString(DOC_TITLE)) + 4;
  const HEADER_GUTTER = 20;

  let headerTextX = PAGE_MARGIN;
  if (logo) headerTextX = PAGE_MARGIN + 72;
  const providerWidth = right - RIGHT_BLOCK - HEADER_GUTTER - headerTextX;

  const providerLines = [
    provider.address,
    provider.pincode ? `PIN ${provider.pincode}` : '',
    [provider.phone, provider.email].filter(Boolean).join('  |  '),
    provider.website,
  ]
    .filter((l) => l && String(l).trim() !== '')
    .join('\n');

  doc.font('Helvetica').fontSize(8);
  const detailsHeight = doc.heightOfString(providerLines, {
    width: providerWidth,
    lineGap: 1.5,
  });
  const bandHeight = Math.max(118, 56 + detailsHeight + 18);

  doc.rect(0, 0, pageWidth, bandHeight).fill(ACCENT);

  if (logo) {
    try {
      doc.image(logo, PAGE_MARGIN, 30, { fit: [58, 58] });
    } catch (error) {
      headerTextX = PAGE_MARGIN;
    }
  }

  doc
    .fillColor('#ffffff')
    .font('Helvetica-Bold')
    .fontSize(17)
    .text(provider.registeredName || provider.title || 'Blue Log Pvt Ltd', headerTextX, 32, {
      width: providerWidth,
      lineBreak: false,
      ellipsis: true,
    });

  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor('#dbe4f7')
    .text(providerLines, headerTextX, 56, { width: providerWidth, lineGap: 1.5 });

  doc
    .font('Helvetica-Bold')
    .fontSize(TITLE_SIZE)
    .fillColor('#ffffff')
    .text(DOC_TITLE, right - RIGHT_BLOCK, 38, {
      width: RIGHT_BLOCK,
      align: 'right',
      lineBreak: false,
    });

  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#dbe4f7')
    .text(payment.invoiceNumber || '', right - RIGHT_BLOCK, 68, {
      width: RIGHT_BLOCK,
      align: 'right',
    });

  /* ── Bill to / invoice meta ── */
  let y = bandHeight + 28;
  const colWidth = (contentWidth - 24) / 2;

  doc
    .font('Helvetica-Bold')
    .fontSize(8.5)
    .fillColor(MUTED)
    .text('BILL TO', PAGE_MARGIN, y);

  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor(INK)
    .text(payment.billTo?.companyName || payment.customerName || '-', PAGE_MARGIN, y + 14, {
      width: colWidth,
    });

  const billLines = [
    payment.billTo?.companyName && payment.billTo?.contactName
      ? `Attn: ${payment.billTo.contactName}`
      : '',
    payment.billTo?.address,
    payment.billTo?.phone,
    payment.billTo?.email,
    payment.billTo?.gstNumber ? `GSTIN: ${payment.billTo.gstNumber}` : '',
    payment.customerCode ? `Customer ID: ${payment.customerCode}` : '',
  ]
    .filter((l) => l && String(l).trim() !== '')
    .join('\n');

  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(BODY)
    .text(billLines, PAGE_MARGIN, y + 32, { width: colWidth, lineGap: 2.5 });

  const billBottom = doc.y;

  // Meta card on the right
  const metaX = PAGE_MARGIN + colWidth + 24;
  const metaRows = [
    ['Invoice No.', payment.invoiceNumber || '-'],
    ['Invoice Date', formatDate(payment.paidOn)],
    ['Payment Ref.', payment.paymentId || '-'],
    ['Payment Type', payment.paymentType || '-'],
  ];

  const metaHeight = 18 + metaRows.length * 17;
  doc.roundedRect(metaX, y, colWidth, metaHeight, 6).fillAndStroke(SOFT, LINE);

  let metaY = y + 12;
  metaRows.forEach(([label, value]) => {
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(label, metaX + 12, metaY);
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor(INK)
      .text(String(value), metaX + 12, metaY, { width: colWidth - 24, align: 'right' });
    metaY += 17;
  });

  y = Math.max(billBottom, y + metaHeight) + 26;

  /* ── Line item table ── */
  const descWidth = contentWidth * 0.62;
  const amtWidth = contentWidth - descWidth;

  doc.rect(PAGE_MARGIN, y, contentWidth, 24).fill(SOFT);
  doc
    .font('Helvetica-Bold')
    .fontSize(8.5)
    .fillColor(MUTED)
    .text('DESCRIPTION', PAGE_MARGIN + 12, y + 8, { width: descWidth - 24 })
    .text('AMOUNT', PAGE_MARGIN + descWidth, y + 8, { width: amtWidth - 12, align: 'right' });

  y += 24;

  const itemTitle =
    payment.description ||
    payment.milestoneName ||
    `${payment.paymentType} payment${payment.serviceName ? ` - ${payment.serviceName}` : ''}`;

  const itemSubLines = [
    payment.serviceName
      ? `Service: ${payment.serviceName}${payment.packageName ? ` (${payment.packageName})` : ''}`
      : '',
    payment.milestoneName && payment.description ? `Milestone: ${payment.milestoneName}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const itemTop = y + 12;
  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .fillColor(INK)
    .text(itemTitle, PAGE_MARGIN + 12, itemTop, { width: descWidth - 24 });

  if (itemSubLines) {
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(MUTED)
      .text(itemSubLines, PAGE_MARGIN + 12, doc.y + 3, { width: descWidth - 24, lineGap: 2 });
  }

  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor(INK)
    .text(formatMoney(payment.amount), PAGE_MARGIN + descWidth, itemTop, {
      width: amtWidth - 12,
      align: 'right',
    });

  y = Math.max(doc.y, itemTop + 16) + 12;
  doc.moveTo(PAGE_MARGIN, y).lineTo(right, y).strokeColor(LINE).lineWidth(1).stroke();
  y += 14;

  const rowsTop = y;

  /*
    Two columns below the line item: the project account on the left, the
    totals for this invoice on the right. Sized explicitly rather than off the
    table's column split, so the panel can never run under the totals.
  */
  const panelW = contentWidth * 0.52;
  const totalsWidth = contentWidth * 0.42;
  const totalsX = PAGE_MARGIN + contentWidth - totalsWidth;

  const totalRow = (label, value) => {
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(BODY)
      .text(label, totalsX, y, { width: totalsWidth * 0.55 })
      .text(value, totalsX + totalsWidth * 0.55, y, {
        width: totalsWidth * 0.45 - 12,
        align: 'right',
      });
    y += 16;
  };

  totalRow('Subtotal', formatMoney(payment.amount));
  if (Number(payment.taxPercent) > 0) {
    totalRow(`GST @ ${payment.taxPercent}%`, formatMoney(payment.taxAmount));
  }

  y += 2;
  doc.roundedRect(totalsX - 10, y, totalsWidth, 30, 5).fill(ACCENT);
  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .fillColor('#ffffff')
    .text('Amount Paid', totalsX + 2, y + 10, { width: totalsWidth * 0.5 })
    .text(formatMoney(payment.totalAmount), totalsX + totalsWidth * 0.5, y + 10, {
      width: totalsWidth * 0.5 - 14,
      align: 'right',
    });
  const totalsBottom = y + 30;

  /*
    ── Project account (left) ──

    An invoice for one instalment is meaningless on its own: the customer
    wants to see the whole project value, what this payment settles and what
    is still owed. Everything is worked out from the contracted value, which
    excludes tax, so the GST above is not part of this arithmetic.
  */
  const projectTotal = Number(payment.agreementTotal) || 0;

  if (projectTotal > 0) {
    const paidBefore = Math.max(Number(ledger.paidBefore) || 0, 0);
    const thisPayment = Number(payment.amount) || 0;
    const balance = Math.max(projectTotal - paidBefore - thisPayment, 0);

    const rows = [
      ['Total Project Value', formatMoney(projectTotal), false],
      ...(paidBefore > 0 ? [['Less: Received earlier', `- ${formatMoney(paidBefore)}`, false]] : []),
      [`Less: This payment (${payment.paymentType})`, `- ${formatMoney(thisPayment)}`, false],
      ['Balance Due', formatMoney(balance), true],
    ];

    const panelH = 26 + rows.length * 17 + 6;
    doc.roundedRect(PAGE_MARGIN, rowsTop, panelW, panelH, 6).fillAndStroke(SOFT, LINE);

    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor(MUTED)
      .text('PROJECT ACCOUNT', PAGE_MARGIN + 12, rowsTop + 10);

    let py = rowsTop + 26;
    rows.forEach(([label, value, isTotal], i) => {
      if (isTotal) {
        doc
          .moveTo(PAGE_MARGIN + 12, py - 4)
          .lineTo(PAGE_MARGIN + panelW - 12, py - 4)
          .strokeColor(LINE)
          .lineWidth(1)
          .stroke();
      }
      doc
        .font(isTotal ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(isTotal ? 10 : 9)
        .fillColor(isTotal ? (balance > 0 ? '#b91c1c' : '#047857') : BODY)
        .text(label, PAGE_MARGIN + 12, py, { width: panelW * 0.58 })
        .text(value, PAGE_MARGIN + panelW * 0.58, py, {
          width: panelW * 0.42 - 12,
          align: 'right',
        });
      py += i === rows.length - 2 ? 21 : 17;
    });

    y = Math.max(totalsBottom, rowsTop + panelH) + 16;
  } else {
    y = totalsBottom + 16;
  }

  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(MUTED)
    .text('Amount in words', PAGE_MARGIN, y);
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor(INK)
    .text(amountInWords(payment.totalAmount), PAGE_MARGIN, y + 13, { width: contentWidth * 0.72 });

  y = doc.y + 22;

  /* ── How the money arrived ── */
  doc.roundedRect(PAGE_MARGIN, y, contentWidth, 74, 6).fillAndStroke(SOFT, LINE);

  const cells = [
    ['Payment Mode', payment.mode || '-'],
    ['Reference', payment.reference || '-'],
    ['Received On', formatDate(payment.paidOn)],
  ];

  const cellWidth = (contentWidth - 24) / cells.length;
  cells.forEach(([label, value], i) => {
    const cx = PAGE_MARGIN + 12 + i * cellWidth;
    doc.font('Helvetica').fontSize(8).fillColor(MUTED).text(label, cx, y + 16, {
      width: cellWidth - 10,
    });
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor(INK)
      .text(String(value), cx, y + 30, { width: cellWidth - 10 });
  });

  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor('#047857')
    .text('PAID', PAGE_MARGIN + 12, y + 54);

  y += 92;

  if (payment.notes) {
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(MUTED).text('NOTES', PAGE_MARGIN, y);
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(BODY)
      .text(payment.notes, PAGE_MARGIN, y + 13, { width: contentWidth * 0.7, lineGap: 2 });
    y = doc.y + 16;
  }

  /* ── Footer, pinned to the bottom of the page ── */
  const footerY = doc.page.height - PAGE_MARGIN - 34;
  doc
    .moveTo(PAGE_MARGIN, footerY)
    .lineTo(right, footerY)
    .strokeColor(LINE)
    .lineWidth(1)
    .stroke();

  doc
    .font('Helvetica')
    .fontSize(7.5)
    .fillColor(MUTED)
    .text(
      'This is a computer-generated invoice and does not require a signature.',
      PAGE_MARGIN,
      footerY + 10,
      { width: contentWidth * 0.6 }
    );

  doc
    .font('Helvetica')
    .fontSize(7.5)
    .fillColor(MUTED)
    .text(
      provider.website || provider.email || '',
      PAGE_MARGIN,
      footerY + 10,
      { width: contentWidth, align: 'right' }
    );

  doc.end();
};

module.exports = { buildInvoicePdf, amountInWords, formatMoney };
