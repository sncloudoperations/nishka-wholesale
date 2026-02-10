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

/**
 * Export data to PDF (Basic Browser Print)
 * @param {Array} data - Array of objects
 * @param {String} title - Title of the report
 * @param {Array} columns - Array of column keys to include
 */
export const exportToPDF = (data, title = 'Report', columns = []) => {
    // Check if we have data
    if (!data || !data.length) {
        console.warn('No data to print');
        return;
    }

    // Use headers from data if columns not provided
    const headers = columns.length ? columns : Object.keys(data[0]);

    // Create a new window for printing
    const printWindow = window.open('', '_blank');

    const htmlContent = `
    <html>
      <head>
        <title>${title}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          h1 { text-align: center; color: #333; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 12px; }
          th { background-color: #f2f2f2; font-weight: bold; }
          tr:nth-child(even) { background-color: #f9f9f9; }
        </style>
      </head>
      <body>
        <h1>${title}</h1>
        <p>Generated on: ${new Date().toLocaleString()}</p>
        <table>
          <thead>
            <tr>
              ${headers.map(h => `<th>${h.toUpperCase()}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${data.map(row => `
              <tr>
                ${headers.map(header => `<td>${row[header] !== undefined && row[header] !== null ? row[header] : ''}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </body>
    </html>
  `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();

    // Give time for styles to load
    setTimeout(() => {
        printWindow.print();
        printWindow.close();
    }, 500);
};
