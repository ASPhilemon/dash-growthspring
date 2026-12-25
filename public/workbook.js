'use strict';

// Offline exports. A single worksheet with inline strings and numeric amount cells.
function workbook(rows, esc) {
  const xml = 'http://schemas.openxmlformats.org/',
    sheet = xml + 'spreadsheetml/2006/main',
    rel = xml + 'officeDocument/2006/relationships';
  const links = (type, target) =>
    `<Relationships xmlns="${xml}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${target}"/></Relationships>`;
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const cells = rows.map(r => '<row>' + r.map(v => typeof v === 'number' ? `<c><v>${v}</v></c>` :
      `<c t="inlineStr"><is><t>${esc(v).replace(/[\x00-\x08\x0B-\x1F]/g,'')}</t></is></c>`).join('') + '</row>')
    .join('');
  const cols = rows[0].map((x, i) =>
    `<col min="${i+1}" max="${i+1}" customWidth="1" width="${Math.min(50,Math.max(15,...rows.map(r=>String(r[i]||'').length+5)))}"/>`
    ).join('');
  return zip({
    '[Content_Types].xml': `<Types xmlns="${xml}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}worksheet+xml"/></Types>`,
    '_rels/.rels': links('officeDocument', 'xl/workbook.xml'),
    'xl/workbook.xml': `<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="GrowthSpring" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': links('worksheet', 'worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${sheet}"><cols>${cols}</cols><sheetData>${cells}</sheetData></worksheet>`
  });
}

function zip(files) {
  const body = [],
    directory = [],
    encode = s => new TextEncoder().encode(s);
  const u16 = n => [n & 255, n >> 8 & 255],
    u32 = n => [...u16(n), ...u16(n >>> 16)];
  let size = 0,
    count = 0;
  for (const [name, content] of Object.entries(files)) {
    const bytes = encode(content),
      file = encode(name),
      n = bytes.length;
    let crc = -1;
    for (const b of bytes) {
      crc ^= b;
      for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
    const common = [20, 0, 0, 0, 0, 0, 0, 0, 33, 0, ...u32(~crc), ...u32(n), ...u32(n), ...u16(file.length), 0,
    0];
    body.push(new Uint8Array([80, 75, 3, 4, ...common, ...file]), bytes);
    directory.push(80, 75, 1, 2, 20, 0, ...common, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(size), ...file);
    size += 30 + file.length + n;
    count++;
  }
  return new Blob([...body, new Uint8Array(directory), new Uint8Array([80, 75, 5, 6, 0, 0, 0, 0, ...u16(count),
    ...u16(count), ...u32(directory.length), ...u32(size), 0, 0
  ])], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
}
