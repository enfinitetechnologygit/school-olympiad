import ExcelJS from 'exceljs';
import JSZip from 'jszip';

const spreadsheetNamespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

// ExcelJS matches literal tag names, so valid tags such as x:workbook need
// their SpreadsheetML prefix removed before ExcelJS can read the archive.
function normalizeSpreadsheetXml(xml: string): string {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  if (document.getElementsByTagName('parsererror').length) {
    throw new Error('Invalid workbook XML.');
  }

  let changed = false;
  for (const element of Array.from(document.getElementsByTagNameNS(spreadsheetNamespace, '*'))) {
    if (!element.prefix) continue;
    const replacement = document.createElementNS(spreadsheetNamespace, element.localName);
    for (const attribute of Array.from(element.attributes)) {
      replacement.setAttributeNS(attribute.namespaceURI, attribute.name, attribute.value);
    }
    replacement.setAttributeNS('http://www.w3.org/2000/xmlns/', 'xmlns', spreadsheetNamespace);
    while (element.firstChild) replacement.appendChild(element.firstChild);
    element.parentNode!.replaceChild(replacement, element);
    changed = true;
  }
  return changed ? new XMLSerializer().serializeToString(document) : xml;
}

export async function loadExcelWorkbook(bytes: ArrayBuffer): Promise<ExcelJS.Workbook> {
  try {
    const archive = await JSZip.loadAsync(bytes);
    let changed = false;
    for (const entry of Object.values(archive.files)) {
      if (entry.dir || !entry.name.startsWith('xl/') || !entry.name.endsWith('.xml')) continue;
      const xml = await entry.async('string');
      const normalized = normalizeSpreadsheetXml(xml);
      if (normalized !== xml) {
        archive.file(entry.name, normalized);
        changed = true;
      }
    }
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(changed ? await archive.generateAsync({ type: 'arraybuffer' }) : bytes);
    return workbook;
  } catch (cause) {
    throw new Error('Unable to read this Excel file. Save it as an .xlsx workbook and try again.', { cause });
  }
}
