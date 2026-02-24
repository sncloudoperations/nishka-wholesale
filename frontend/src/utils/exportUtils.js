/**
 * Export data to CSV (Excel compatible)
 * @param {Array} data - Array of objects to export
 * @param {String} fileName - Name of the file without extension
 */
export const exportToExcel = (data, fileName = 'export') => {
  if (!data || !data.length) {
    console.warn('No data to export');
    return;
  }

  // Get headers from first object keys
  const headers = Object.keys(data[0]);

  // Create CSV content
  const csvContent = [
    headers.join(','), // Header row
    ...data.map(row =>
      headers.map(fieldName => {
        let value = row[fieldName];
        // Handle strings with commas by wrapping in quotes
        if (typeof value === 'string' && value.includes(',')) {
          value = `"${value}"`;
        }
        return value;
      }).join(',')
    )
  ].join('\n');

  // Create download link
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${fileName}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Export data to PDF using jsPDF and AutoTable
 * @param {Array} data - Array of objects
 * @param {String} title - Title of the report
 * @param {Array} columns - Array of column keys/headers
 */
export const exportToPDF = (data, title = 'Report', columns = [], company = null, theme = null) => {
  if (!data || !data.length) {
    console.warn('No data to export');
    return;
  }

  const doc = new jsPDF();
  let currentY = 15;

  // --- Branding Section ---
  if (company) {
    // Company Name
    doc.setFontSize(20);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(theme?.primaryColor || '#0f172a');
    doc.text(company.companyName || 'My Company', 14, currentY);
    currentY += 8;

    // Address & Contact
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.setTextColor(100);

    const details = [
      company.address,
      [company.city, company.state, company.pincode].filter(Boolean).join(', '),
      company.phone && `Ph: ${company.phone}`,
      company.email && `Email: ${company.email}`
    ].filter(Boolean);

    details.forEach(line => {
      doc.text(String(line), 14, currentY);
      currentY += 5;
    });

    currentY += 5; // Spacing
  } else {
    currentY = 22; // Default start if no company info
  }

  // Report Title
  doc.setFontSize(16);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(40);
  doc.text(title, 14, currentY);
  currentY += 8;

  // Add Timestamp
  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(100);
  doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, currentY);
  currentY += 5;

  // Prepare Table Data
  const tableHeaders = columns.length ? columns.map(c => c.header || c) : Object.keys(data[0]);
  const tableKeys = columns.length ? columns.map(c => c.key || c) : Object.keys(data[0]);

  const tableData = data.map(row => tableKeys.map(key => {
    const val = row[key];
    return val !== undefined && val !== null ? String(val) : '';
  }));

  // Generate Table
  autoTable(doc, {
    head: [tableHeaders],
    body: tableData,
    startY: currentY + 5,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: {
      fillColor: theme?.primaryColor || [15, 23, 42], // Use theme color or Default Midnight (#0f172a)
      textColor: 255
    },
  });

  doc.save(`${title.replace(/\s+/g, '_').toLowerCase()}_${new Date().getTime()}.pdf`);
};
