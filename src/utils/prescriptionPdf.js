import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export function parsePrescriptionMedicines(record) {
  if (Array.isArray(record?.medications) && record.medications.length > 0) {
    return record.medications.map((m) => ({
      name: String(m?.name || 'Medication').trim(),
      dosage: String(m?.dosage || 'As directed').trim(),
      notes: String(m?.notes || m?.timing || '').trim(),
    }));
  }
  const items = String(record?.medicines || '')
    .split(' | ')
    .filter(Boolean);
  if (items.length === 0) {
    return [{ name: 'No medications listed', dosage: '—', notes: '' }];
  }
  return items.map((item) => {
    const idx = item.indexOf(': ');
    const name = idx >= 0 ? item.slice(0, idx).trim() : item.trim();
    const rest = idx >= 0 ? item.slice(idx + 2).trim() : 'As directed';
    return { name, dosage: rest, notes: '' };
  });
}

function normalizeRecordData(record) {
  const doctor = record?.appointment?.doctor || {};
  const patient = record?.appointment?.patient || {};
  const doctorNameRaw = doctor?.user?.fullName || record?.doctorName || 'Physician';
  const doctorName = doctorNameRaw.startsWith('Dr.') ? doctorNameRaw : `Dr. ${doctorNameRaw}`;
  const patientName = patient?.user?.fullName || record?.patientName || 'Patient';
  const clinicName = doctor?.hospitalName || 'MedVault Partner Clinic';
  const clinicAddrParts = [doctor?.area, doctor?.city, doctor?.state, doctor?.pincode]
    .map((p) => String(p || '').trim())
    .filter(Boolean);
  const clinicAddress = clinicAddrParts.join(', ') || doctor?.clinicAddress || '';
  const specialization = doctor?.specialization || 'General Practice';
  const licenseNumber = doctor?.licenseNumber || 'N/A';
  const age = patient?.age || 'N/A';
  const gender = patient?.gender || 'N/A';
  const reason = record?.appointment?.reason || 'General Consultation';
  const issuedDate = record?.issuedDate || new Date().toISOString().slice(0, 10);
  const refId = `MV-${String(record?.appointment?.id || record?.id || 'RX').slice(-8).toUpperCase()}`;
  const notes = record?.doctorNotes || record?.notes || 'No additional notes provided.';
  const meds = parsePrescriptionMedicines(record);

  return {
    doctorName,
    specialization,
    licenseNumber,
    clinicName,
    clinicAddress,
    patientName,
    age,
    gender,
    reason,
    issuedDate,
    refId,
    notes,
    meds,
    fileId: record?.appointment?.id || record?.id || 'prescription',
  };
}

function drawShieldLogo(doc, x, y, size = 8) {
  doc.setFillColor(37, 99, 235);
  doc.roundedRect(x, y, size, size, 1.6, 1.6, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.8);
  const cx = x + size / 2;
  const cy = y + size / 2;
  const arm = size * 0.24;
  doc.line(cx - arm, cy, cx + arm, cy);
  doc.line(cx, cy - arm, cx, cy + arm);
}

/**
 * Generates and downloads an A4 digital prescription PDF
 * using the Classic Clinical (Rx Letterhead) layout.
 */
export function generatePrescriptionPdf(record) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const data = normalizeRecordData(record);

  // Thin dark-navy top accent bar
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 5, 'F');

  // Header left: Brand + Doctor details
  drawShieldLogo(doc, 18, 15, 8);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text('MedVault', 29, 21);

  doc.setFontSize(11);
  doc.text(data.doctorName, 18, 33);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`${data.specialization}  ·  Reg. ${data.licenseNumber}`, 18, 38.5);
  doc.text(
    [data.clinicName, data.clinicAddress].filter(Boolean).join(', '),
    18,
    43.5,
    { maxWidth: 118 }
  );

  // Header right: Classic Rx emblem + issue metadata
  doc.setFont('times', 'bold');
  doc.setFontSize(34);
  doc.setTextColor(15, 23, 42);
  doc.text('Rx', 192, 26, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Issued: ${data.issuedDate}`, 192, 35, { align: 'right' });
  doc.text(`Ref: #${data.refId}`, 192, 40.5, { align: 'right' });

  // Pale-slate patient summary strip
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(18, 52, 174, 15, 2, 2, 'F');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);

  doc.setFont('helvetica', 'bold');
  doc.text('Patient:', 24, 61);
  doc.setFont('helvetica', 'normal');
  doc.text(String(data.patientName).slice(0, 28), 37, 61);

  doc.setFont('helvetica', 'bold');
  doc.text('Age / Sex:', 94, 61);
  doc.setFont('helvetica', 'normal');
  doc.text(`${data.age} / ${data.gender}`, 111, 61);

  doc.setFont('helvetica', 'bold');
  doc.text('Visit:', 142, 61);
  doc.setFont('helvetica', 'normal');
  doc.text(String(data.reason).slice(0, 25), 151, 61);

  // Minimal horizontal-rule-only medication table
  autoTable(doc, {
    startY: 75,
    margin: { left: 18, right: 18 },
    head: [['#', 'MEDICATION', 'DOSAGE & FREQUENCY', 'NOTES']],
    body: data.meds.map((m, idx) => [String(idx + 1), m.name, m.dosage, m.notes || 'As directed']),
    theme: 'plain',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: 255,
      fontSize: 8.5,
      fontStyle: 'bold',
      cellPadding: { top: 4.2, bottom: 4.2, left: 4, right: 4 },
    },
    bodyStyles: {
      fontSize: 9.5,
      textColor: [15, 23, 42],
      cellPadding: { top: 5.5, bottom: 5.5, left: 4, right: 4 },
      lineColor: [226, 232, 240],
      lineWidth: { bottom: 0.35 },
    },
    columnStyles: {
      0: { cellWidth: 10, textColor: [71, 85, 105] },
      1: { cellWidth: 56, fontStyle: 'bold' },
      2: { cellWidth: 64 },
      3: { cellWidth: 44, textColor: [71, 85, 105] },
    },
  });

  // Rounded Clinical Advice & Follow-up box
  const boxY = Math.min((doc.lastAutoTable?.finalY || 120) + 12, 215);
  const splitNotes = doc.splitTextToSize(data.notes, 160);
  const boxH = Math.max(28, 16 + splitNotes.length * 5.2);
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(18, boxY, 174, boxH, 3, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Clinical Advice & Follow-up', 25, boxY + 9);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(splitNotes, 25, boxY + 16);

  // Signature block & footer
  const sigY = 262;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);
  doc.line(134, sigY, 192, sigY);
  doc.setFont('times', 'italic');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(data.doctorName, 163, sigY - 3, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Doctor's Signature", 163, sigY + 5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Digitally verified by MedVault', 18, sigY + 1);

  doc.setDrawColor(226, 232, 240);
  doc.line(18, 275, 192, 275);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Electronic prescription issued via MedVault. Valid without physical stamp.', 18, 281);

  doc.save(`MedVault_Prescription_${data.fileId}.pdf`);
}
