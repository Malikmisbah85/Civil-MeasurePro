const PDFDocument = require('pdfkit');

function generateEstimatePDF(project, res) {
  const doc = new PDFDocument({ margin: 45, size: 'A4' });

  const safeTitle = (project.ProjectName || 'Estimate')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 40);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="CivilMeasurePro_${safeTitle}.pdf"`
  );

  doc.pipe(res);

  // Header Banner (Dark Blue + Orange Accent)
  doc.rect(0, 0, doc.page.width, 95).fill('#0F172A');
  doc.rect(0, 95, doc.page.width, 6).fill('#F97316');

  doc
    .fillColor('#FFFFFF')
    .fontSize(22)
    .font('Helvetica-Bold')
    .text('CIVILMEASURE PRO', 45, 28);

  doc
    .fillColor('#F97316')
    .fontSize(10)
    .font('Helvetica-Bold')
    .text('CONSTRUCTION QUANTITY, WASTAGE & COST ESTIMATE REPORT', 45, 56);

  doc
    .fillColor('#CBD5E1')
    .fontSize(9)
    .font('Helvetica')
    .text(`Generated: ${new Date().toLocaleString()}`, 45, 73);

  doc.moveDown(3.5);

  // Section 1: Project Information
  doc
    .fillColor('#0F172A')
    .fontSize(13)
    .font('Helvetica-Bold')
    .text('1. PROJECT OVERVIEW', 45, 120);

  doc
    .moveTo(45, 138)
    .lineTo(550, 138)
    .strokeColor('#F97316')
    .lineWidth(1.5)
    .stroke();

  const startY = 148;
  doc.fontSize(10).font('Helvetica').fillColor('#1E293B');

  doc.text(`Project Name: ${project.ProjectName}`, 45, startY);
  doc.text(`Work Category: ${project.WorkType}`, 310, startY);

  doc.text(`Site Location: ${project.Location || 'Not Specified'}`, 45, startY + 18);
  doc.text(`Status: ${project.Status} (${project.ProgressPercent}% Complete)`, 310, startY + 18);

  doc.text(`Prepared For: ${project.OwnerName || 'Registered Engineer'}`, 45, startY + 36);
  doc.text(`Project ID: #CMP-${project.ProjectID}`, 310, startY + 36);

  // Section 2: Quantity & Smart Wastage Summary
  const sec2Y = 215;
  doc
    .fillColor('#0F172A')
    .fontSize(13)
    .font('Helvetica-Bold')
    .text('2. QUANTITY & SMART WASTAGE ANALYSIS', 45, sec2Y);

  doc
    .moveTo(45, sec2Y + 18)
    .lineTo(550, sec2Y + 18)
    .strokeColor('#F97316')
    .lineWidth(1.5)
    .stroke();

  const boxY = sec2Y + 28;
  doc.rect(45, boxY, 505, 58).fill('#F8FAFC').stroke('#CBD5E1');

  doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10);
  doc.text('Net Measured Qty', 60, boxY + 10);
  doc.text('Wastage Allowance', 235, boxY + 10);
  doc.text('Total Order Quantity', 400, boxY + 10);

  doc.fillColor('#F97316').font('Helvetica-Bold').fontSize(12);
  doc.text(`${Number(project.NetQuantity).toFixed(2)} ${project.Unit}`, 60, boxY + 30);
  doc.text(`${Number(project.WastagePercent).toFixed(1)}%`, 235, boxY + 30);
  doc.text(
    `${Number(project.TotalQuantityWithWastage).toFixed(2)} ${project.Unit}`,
    400,
    boxY + 30
  );

  // Section 3: Material Breakdown
  let currentY = boxY + 82;
  doc
    .fillColor('#0F172A')
    .fontSize(13)
    .font('Helvetica-Bold')
    .text('3. ESTIMATED MATERIAL & COST BREAKDOWN', 45, currentY);

  doc
    .moveTo(45, currentY + 18)
    .lineTo(550, currentY + 18)
    .strokeColor('#F97316')
    .lineWidth(1.5)
    .stroke();

  currentY += 28;

  // Table Header
  doc.rect(45, currentY, 505, 24).fill('#0F172A');
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9.5);
  doc.text('Material / Item', 55, currentY + 7);
  doc.text('Required Qty', 240, currentY + 7);
  doc.text('Unit Rate (PKR)', 345, currentY + 7);
  doc.text('Subtotal (PKR)', 450, currentY + 7);

  currentY += 24;

  let breakdown = [];
  try {
    if (project.MaterialBreakdownJSON) {
      breakdown = JSON.parse(project.MaterialBreakdownJSON);
    }
  } catch (e) {
    breakdown = [];
  }

  if (Array.isArray(breakdown) && breakdown.length > 0) {
    breakdown.forEach((item, idx) => {
      if (idx % 2 === 1) {
        doc.rect(45, currentY, 505, 22).fill('#F8FAFC');
      }
      doc.fillColor('#1E293B').font('Helvetica').fontSize(9.5);
      doc.text(String(item.material || '-'), 55, currentY + 6, { width: 175 });
      doc.text(`${item.quantity || 0} ${item.unit || ''}`, 240, currentY + 6);
      doc.text(`Rs. ${Number(item.rate || 0).toLocaleString()}`, 345, currentY + 6);
      doc.text(`Rs. ${Number(item.cost || 0).toLocaleString()}`, 450, currentY + 6);
      currentY += 22;
    });
  } else {
    doc.fillColor('#475569').font('Helvetica').fontSize(9.5);
    doc.text(
      `${project.WorkType} Composite Work (${Number(project.TotalQuantityWithWastage).toFixed(2)} ${project.Unit})`,
      55,
      currentY + 6
    );
    doc.text(`Rs. ${Number(project.EstimatedCost).toLocaleString()}`, 450, currentY + 6);
    currentY += 24;
  }

  // Section 4: Financial & Budget Overrun Summary
  currentY += 18;
  doc
    .fillColor('#0F172A')
    .fontSize(13)
    .font('Helvetica-Bold')
    .text('4. BUDGET & OVERRUN ALERT STATUS', 45, currentY);

  doc
    .moveTo(45, currentY + 18)
    .lineTo(550, currentY + 18)
    .strokeColor('#F97316')
    .lineWidth(1.5)
    .stroke();

  currentY += 28;
  const allocated = Number(project.AllocatedBudget || 0);
  const estimated = Number(project.EstimatedCost || 0);
  const actual = Number(project.ActualExpense || 0);
  const isOverrun = allocated > 0 && (estimated > allocated || actual > allocated);

  doc.fontSize(10).font('Helvetica').fillColor('#1E293B');
  doc.text(`Allocated Budget: PKR ${allocated.toLocaleString()}`, 45, currentY);
  doc.text(`Estimated Cost: PKR ${estimated.toLocaleString()}`, 45, currentY + 18);
  doc.text(`Actual Expense Recorded: PKR ${actual.toLocaleString()}`, 45, currentY + 36);

  currentY += 62;
  if (isOverrun) {
    doc.rect(45, currentY, 505, 32).fill('#FEF2F2').stroke('#DC2626');
    doc
      .fillColor('#DC2626')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(
        'ALERT: BUDGET OVERRUN DETECTED! Estimated or actual cost exceeds allocated budget.',
        55,
        currentY + 10
      );
  } else {
    doc.rect(45, currentY, 505, 32).fill('#F0FDF4').stroke('#16A34A');
    doc
      .fillColor('#15803D')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(
        'STATUS: WITHIN BUDGET. Project costs are within the allocated financial limit.',
        55,
        currentY + 10
      );
  }

  // Footer
  doc
    .fillColor('#64748B')
    .font('Helvetica')
    .fontSize(8.5)
    .text(
      'CivilMeasure Pro — Smart Civil Engineering Measurement, Rate Scraping & Cost Estimation System',
      45,
      doc.page.height - 50,
      { align: 'center', width: 505 }
    );

  doc.end();
}

module.exports = {
  generateEstimatePDF
};