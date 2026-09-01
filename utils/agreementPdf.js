const PDFDocument = require('pdfkit');

/*
  Builds the signed service agreement PDF for one Customer.

  This is the counterpart to invoicePdf.js and follows the same house style, so
  the paperwork a client receives looks like it came from one company. It is
  generated on demand from the stored customer, which means the copy downloaded
  months later is the same document that was signed - the money, the scope and
  the signature all come from the record, never recomputed from live pricing.

  Only issued for a signed agreement; the caller is responsible for checking
  that, since an unsigned draft is not a document anyone should be filing.
*/

const PAGE_MARGIN = 42;
const INK = '#16203a';
const BODY = '#3f4a63';
const MUTED = '#7b869e';
const LINE = '#e3e8f0';
const ACCENT = '#1e3a8a';
const SOFT = '#f7f9fc';
const CREDIT = '#be123c';

/*
  Same constraint as the invoice: pdfkit's built-in Helvetica is WinAnsi and
  has no rupee glyph, so U+20B9 would render as a stray superscript one.
*/
const RUPEE = 'Rs.';

const formatMoney = (value) => {
  const n = Number(value) || 0;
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

const formatDateTime = (value) => {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return `${formatDate(d)} at ${d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};

/*
  Logos are uploaded at whatever resolution the phone or designer produced -
  the current one is 1254x1254, which pdfkit embeds whole even though it is
  drawn at 58pt. That alone was three quarters of a megabyte on every
  agreement. Cloudinary can resize at delivery time, so ask it for something
  the size we actually draw; any other host is fetched as-is.
*/
const thumbnailUrl = (url) => {
  const CLOUDINARY = /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/i;
  const match = url.match(CLOUDINARY);
  if (!match) return url;
  // skip if a transformation is already in the path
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
    return Buffer.from(await res.arrayBuffer());
  } catch (error) {
    // a missing logo must never cost the client their agreement
    return null;
  }
};

/* The drawn signature is stored as a data URL on the customer record */
const decodeSignature = (dataUrl) => {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:image\/(png|jpe?g);base64,(.+)$/i);
  if (!match) return null;
  try {
    return Buffer.from(match[2], 'base64');
  } catch (error) {
    return null;
  }
};

const TERMS = [
  'The scope above is what is included. Anything outside it is treated as a change request and quoted separately.',
  'The client will supply the content, access and approvals needed to carry out the work without undue delay.',
  'Timelines assume the client responds to review requests within a reasonable period.',
  'The advance is non-refundable once work has started.',
  'Ownership of the delivered work passes to the client on receipt of full payment.',
  'Either party may end this agreement in writing; the client pays for work completed up to that point.',
];

const buildAgreementPdf = async (customer, company, stream) => {
  const doc = new PDFDocument({ size: 'A4', margin: PAGE_MARGIN });
  doc.pipe(stream);

  const pageWidth = doc.page.width;
  const pageHeight = doc.page.height;
  const contentWidth = pageWidth - PAGE_MARGIN * 2;
  const right = PAGE_MARGIN + contentWidth;

  const provider = company || {};
  const logo = await fetchLogo(provider.logo);
  // the authorised signatory's signature from General Settings, if one is set
  const providerSignature = await fetchLogo(provider.signature);

  /*
    Guard every section against running off the page. The scope summary and the
    add-on list are free-form, so the length is not knowable up front.
  */
  const ensureRoom = (needed) => {
    if (doc.y + needed > pageHeight - PAGE_MARGIN - 24) {
      doc.addPage();
      doc.y = PAGE_MARGIN;
    }
  };

  const sectionTitle = (label) => {
    ensureRoom(40);
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor(MUTED)
      .text(label.toUpperCase(), PAGE_MARGIN, doc.y, { characterSpacing: 1.1 });
    doc.moveDown(0.25);
    const y = doc.y;
    doc.moveTo(PAGE_MARGIN, y).lineTo(right, y).lineWidth(1).strokeColor(LINE).stroke();
    doc.y = y + 10;
  };

  /* ── Header band ──
     The right-hand block is reserved first and the provider details get what
     is left, so a long registered address wraps inside its own column rather
     than running underneath "SERVICE AGREEMENT". The band is then sized to
     whatever that wrapping produced.
  */
  /*
    Size the right column from the title itself. Guessing a width wrapped
    "SERVICE AGREEMENT" onto two lines and dropped it straight on top of the
    agreement number.
  */
  const DOC_TITLE = 'SERVICE AGREEMENT';
  const TITLE_SIZE = 18;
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

  // Measure before painting, so the band can never crop the text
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
    .text(provider.registeredName || provider.title || 'Blue Log', headerTextX, 32, {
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
    .text(customer.agreementNumber || '', right - RIGHT_BLOCK, 66, {
      width: RIGHT_BLOCK,
      align: 'right',
    });

  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor('#dbe4f7')
    .text(`Signed ${formatDate(customer.agreementSignedAt)}`, right - RIGHT_BLOCK, 82, {
      width: RIGHT_BLOCK,
      align: 'right',
    });

  doc.y = bandHeight + 28;

  /* ── Parties ── */
  sectionTitle('Parties');

  const colWidth = (contentWidth - 24) / 2;
  const partiesTop = doc.y;

  doc
    .font('Helvetica-Bold')
    .fontSize(8)
    .fillColor(MUTED)
    .text('SERVICE PROVIDER', PAGE_MARGIN, partiesTop, { characterSpacing: 0.8 });
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(INK)
    .text(provider.registeredName || provider.title || '-', PAGE_MARGIN, partiesTop + 13, {
      width: colWidth,
    });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(BODY)
    .text(
      [provider.address, provider.pincode ? `PIN ${provider.pincode}` : '']
        .filter(Boolean)
        .join('\n'),
      PAGE_MARGIN,
      partiesTop + 30,
      { width: colWidth, lineGap: 2.5 }
    );
  const providerBottom = doc.y;

  const clientX = PAGE_MARGIN + colWidth + 24;
  doc
    .font('Helvetica-Bold')
    .fontSize(8)
    .fillColor(MUTED)
    .text('CLIENT', clientX, partiesTop, { characterSpacing: 0.8 });
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(INK)
    .text(customer.companyName || customer.customerName || '-', clientX, partiesTop + 13, {
      width: colWidth,
    });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(BODY)
    .text(
      [
        customer.companyName && customer.customerName ? `Attn: ${customer.customerName}` : '',
        customer.address,
        [customer.phone, customer.email].filter(Boolean).join('  |  '),
        customer.gstNumber ? `GSTIN: ${customer.gstNumber}` : '',
        customer.customerId ? `Customer ID: ${customer.customerId}` : '',
      ]
        .filter((l) => l && String(l).trim() !== '')
        .join('\n'),
      clientX,
      partiesTop + 30,
      { width: colWidth, lineGap: 2.5 }
    );

  doc.y = Math.max(providerBottom, doc.y) + 18;

  /* ── Scope ── */
  sectionTitle('Scope of Work');

  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor(INK)
    .text(customer.serviceName || '-', PAGE_MARGIN, doc.y, { width: contentWidth });

  if (customer.packageName) {
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor(ACCENT)
      .text(customer.packageName, PAGE_MARGIN, doc.y + 2, { width: contentWidth });
  }

  if (customer.scopeSummary) {
    doc.moveDown(0.5);
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(BODY)
      .text(customer.scopeSummary, PAGE_MARGIN, doc.y, { width: contentWidth, lineGap: 2.5 });
  }

  doc.y += 18;

  /* ── Payment terms, itemised the same way the signing page showed them ── */
  sectionTitle('Payment Terms');

  const lineItems = customer.lineItems || [];
  const packagePrice = customer.packagePrice || 0;
  const itemised = packagePrice > 0 || lineItems.length > 0;
  const lineSubtotal =
    packagePrice + lineItems.reduce((sum, l) => sum + (l.lineTotal || 0), 0);
  const agreedPrice = customer.grossAmount || customer.totalAmount || 0;
  const discount = customer.coupon?.discountAmount || 0;
  const adjustment = itemised ? Math.round((agreedPrice - lineSubtotal) * 100) / 100 : 0;

  const amountX = right - 110;
  const labelWidth = contentWidth - 120;

  const moneyRow = (label, value, opts = {}) => {
    ensureRoom(22);
    const y = doc.y;
    doc
      .font(opts.bold ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(opts.size || 9.5)
      .fillColor(opts.labelColor || (opts.bold ? INK : BODY))
      .text(label, PAGE_MARGIN + (opts.indent || 0), y, { width: labelWidth });
    const labelBottom = doc.y;
    doc
      .font('Helvetica-Bold')
      .fontSize(opts.size || 9.5)
      .fillColor(opts.valueColor || INK)
      .text(value, amountX, y, { width: 110, align: 'right' });
    doc.y = Math.max(labelBottom, y + (opts.size || 9.5) + 4) + (opts.gap || 4);
    if (opts.rule) {
      const ry = doc.y - 2;
      doc.moveTo(PAGE_MARGIN, ry).lineTo(right, ry).lineWidth(0.7).strokeColor(LINE).stroke();
      doc.y = ry + 8;
    }
  };

  if (itemised) {
    if (packagePrice > 0) {
      moneyRow(
        `${customer.packageName || 'Package'}${
          customer.serviceName ? ` - ${customer.serviceName}` : ''
        }`,
        formatMoney(packagePrice),
        { bold: true }
      );
    }
    lineItems.forEach((line) => {
      const qty =
        line.quantity > 1
          ? `   (${formatMoney(line.unitPrice)}${
              line.unitLabel ? ` / ${line.unitLabel}` : ''
            } x ${line.quantity})`
          : '';
      moneyRow(`Add-on: ${line.name}${qty}`, formatMoney(line.lineTotal), { indent: 10 });
    });
    moneyRow('Subtotal', formatMoney(lineSubtotal), { bold: true, rule: true });
  }

  if (adjustment !== 0) {
    moneyRow(
      adjustment < 0 ? 'Negotiated adjustment' : 'Additional charge',
      `${adjustment < 0 ? '- ' : '+ '}${formatMoney(Math.abs(adjustment))}`,
      { valueColor: adjustment < 0 ? CREDIT : INK }
    );
  }

  if (discount > 0) {
    moneyRow(
      `Discount${customer.coupon?.code ? ` (${customer.coupon.code})` : ''}`,
      `- ${formatMoney(discount)}`,
      { valueColor: CREDIT }
    );
  }

  // Total, on its own tinted band
  ensureRoom(40);
  const totalY = doc.y;
  doc.rect(PAGE_MARGIN, totalY, contentWidth, 30).fill(SOFT);
  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .fillColor(INK)
    .text('TOTAL AGREEMENT VALUE', PAGE_MARGIN + 12, totalY + 10, { width: labelWidth });
  doc
    .font('Helvetica-Bold')
    .fontSize(13)
    .fillColor(ACCENT)
    .text(formatMoney(customer.totalAmount), amountX - 12, totalY + 8, {
      width: 110,
      align: 'right',
    });
  doc.y = totalY + 42;

  const balance = Math.max((customer.totalAmount || 0) - (customer.advanceAmount || 0), 0);
  moneyRow(
    `Payable on signing (${customer.advancePercent || 0}%)`,
    formatMoney(customer.advanceAmount),
    { bold: true }
  );
  moneyRow('Payable on delivery', formatMoney(balance), { bold: true });

  doc.moveDown(0.4);
  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor(MUTED)
    .text(
      'All figures are in Indian Rupees. Payment terms may only be varied by written agreement between both parties.',
      PAGE_MARGIN,
      doc.y,
      { width: contentWidth, lineGap: 2 }
    );

  doc.y += 16;

  /* ── Terms ── */
  sectionTitle('Terms & Conditions');
  TERMS.forEach((term, i) => {
    ensureRoom(30);
    const y = doc.y;
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(ACCENT)
      .text(`${i + 1}.`, PAGE_MARGIN, y, { width: 16 });
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(BODY)
      .text(term, PAGE_MARGIN + 18, y, { width: contentWidth - 18, lineGap: 2.5 });
    doc.y += 6;
  });

  doc.y += 12;

  /* ── Signature ── */
  ensureRoom(160);
  sectionTitle('Signature');

  const signature = decodeSignature(customer.signatureImage);
  const signTop = doc.y;
  const boxWidth = (contentWidth - 24) / 2;

  doc.rect(PAGE_MARGIN, signTop, boxWidth, 108).lineWidth(1).strokeColor(LINE).stroke();
  doc
    .font('Helvetica-Bold')
    .fontSize(7.5)
    .fillColor(MUTED)
    .text('SIGNED FOR THE CLIENT', PAGE_MARGIN + 12, signTop + 10, { characterSpacing: 0.8 });

  if (signature) {
    try {
      doc.image(signature, PAGE_MARGIN + 12, signTop + 24, {
        fit: [boxWidth - 24, 44],
        align: 'left',
      });
    } catch (error) {
      /* an unreadable signature blob must not break the download */
    }
  }

  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .fillColor(INK)
    .text(customer.signerName || customer.customerName || '-', PAGE_MARGIN + 12, signTop + 74, {
      width: boxWidth - 24,
    });
  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor(MUTED)
    .text(formatDateTime(customer.agreementSignedAt), PAGE_MARGIN + 12, signTop + 88, {
      width: boxWidth - 24,
    });

  // Provider side
  const provX = PAGE_MARGIN + boxWidth + 24;
  doc.rect(provX, signTop, boxWidth, 108).lineWidth(1).strokeColor(LINE).stroke();
  doc
    .font('Helvetica-Bold')
    .fontSize(7.5)
    .fillColor(MUTED)
    .text('FOR ' + (provider.registeredName || provider.title || 'THE PROVIDER').toUpperCase(),
      provX + 12, signTop + 10, { width: boxWidth - 24, characterSpacing: 0.8 });

  if (providerSignature) {
    try {
      doc.image(providerSignature, provX + 12, signTop + 24, {
        fit: [boxWidth - 24, 44],
        align: 'left',
      });
    } catch (error) {
      /* leave the box blank for a wet signature rather than failing */
    }
  }

  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .fillColor(INK)
    .text(provider.registeredName || provider.title || '-', provX + 12, signTop + 74, {
      width: boxWidth - 24,
    });
  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor(MUTED)
    .text('Authorised signatory', provX + 12, signTop + 88, { width: boxWidth - 24 });

  doc.y = signTop + 120;

  /*
    The audit line. This is what makes the PDF worth keeping rather than just
    a pretty copy: it records how the signature was captured.
  */
  ensureRoom(40);
  doc
    .font('Helvetica')
    .fontSize(7.5)
    .fillColor(MUTED)
    .text(
      [
        `Electronically signed by ${customer.signerName || '-'} on ${formatDateTime(
          customer.agreementSignedAt
        )}`,
        customer.signerIp ? `IP ${customer.signerIp}` : '',
        `Agreement ${customer.agreementNumber || '-'}`,
        `Customer ${customer.customerId || '-'}`,
      ]
        .filter(Boolean)
        .join('   |   '),
      PAGE_MARGIN,
      doc.y,
      { width: contentWidth, lineGap: 2 }
    );

  doc.end();
};

module.exports = { buildAgreementPdf, formatMoney };
