const express = require('express');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const pdfParse = require('pdf-parse');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { prepareGet, prepareRun } = require('../db');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();
const uploadDir = path.join(__dirname, '..', process.env.UPLOAD_DIR || './uploads');

function saveFileAndRecord(buffer, originalName, mimeType, userId, parentId) {
  const ext = path.extname(originalName);
  const storedName = `${uuidv4()}${ext}`;
  const filePath = path.join(uploadDir, storedName);
  fs.writeFileSync(filePath, buffer);

  const fileId = uuidv4();
  prepareRun(
    `INSERT INTO files (id, user_id, original_name, stored_name, mime_type, size, file_path, type, parent_file_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'converted', ?)`,
    [fileId, userId, originalName, storedName, mimeType, buffer.length, filePath, parentId]
  );

  return { id: fileId, name: originalName, size: buffer.length };
}

// POST /api/convert/pdf-to-text
router.post('/pdf-to-text', optionalAuth, async (req, res) => {
  try {
    const { fileId } = req.body;
    if (!fileId) return res.status(400).json({ error: 'fileId is required' });

    const file = prepareGet('SELECT * FROM files WHERE id = ?', [fileId]);
    if (!file) return res.status(404).json({ error: 'File not found' });

    const dataBuffer = fs.readFileSync(file.file_path);
    const data = await pdfParse(dataBuffer);

    const textBuffer = Buffer.from(data.text, 'utf-8');
    const outputName = file.original_name.replace('.pdf', '.txt');
    const result = saveFileAndRecord(textBuffer, outputName, 'text/plain', req.user?.id, fileId);

    prepareRun(
      `INSERT INTO conversions (id, user_id, file_id, output_file_id, operation, source_format, target_format, status, completed_at)
       VALUES (?, ?, ?, ?, 'convert', 'pdf', 'txt', 'completed', datetime('now'))`,
      [uuidv4(), req.user?.id || null, fileId, result.id]
    );

    res.json({ message: 'PDF converted to text', file: result, preview: data.text.substring(0, 500) });
  } catch (error) {
    console.error('PDF to text error:', error);
    res.status(500).json({ error: error.message || 'Conversion failed' });
  }
});

// POST /api/convert/pdf-to-image
router.post('/pdf-to-image', optionalAuth, async (req, res) => {
  try {
    const { fileId, format = 'png' } = req.body;
    if (!fileId) return res.status(400).json({ error: 'fileId is required' });

    const file = prepareGet('SELECT * FROM files WHERE id = ?', [fileId]);
    if (!file) return res.status(404).json({ error: 'File not found' });

    const dataBuffer = fs.readFileSync(file.file_path);
    const data = await pdfParse(dataBuffer);

    const textPreview = (data.text || 'PDF Content').substring(0, 500);
    const width = 816;
    const height = 1056;

    // Build SVG lines safely
    const lines = textPreview.split('\n').slice(0, 35);
    const tspans = lines.map((line, i) =>
      `<tspan x="40" dy="${i === 0 ? 0 : 18}">${escapeXml(line.substring(0, 90))}</tspan>`
    ).join('');

    const svgContent = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="white"/>
      <text x="40" y="60" font-family="sans-serif" font-size="13" fill="#333">${tspans}</text>
      <text x="${width / 2}" y="${height - 30}" font-family="sans-serif" font-size="11" fill="#999" text-anchor="middle">Converted from ${escapeXml(file.original_name)}</text>
    </svg>`;

    const outputFormat = format === 'jpg' ? 'jpeg' : 'png';
    const imageBuffer = await sharp(Buffer.from(svgContent)).toFormat(outputFormat, { quality: 90 }).toBuffer();

    const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const outputName = file.original_name.replace('.pdf', `.${format}`);
    const result = saveFileAndRecord(imageBuffer, outputName, mimeType, req.user?.id, fileId);

    prepareRun(
      `INSERT INTO conversions (id, user_id, file_id, output_file_id, operation, source_format, target_format, status, completed_at)
       VALUES (?, ?, ?, ?, 'convert', 'pdf', ?, 'completed', datetime('now'))`,
      [uuidv4(), req.user?.id || null, fileId, result.id, format]
    );

    res.json({ message: `PDF converted to ${format.toUpperCase()}`, file: result });
  } catch (error) {
    console.error('PDF to image error:', error);
    res.status(500).json({ error: error.message || 'Conversion failed' });
  }
});

// POST /api/convert/image-to-pdf
router.post('/image-to-pdf', optionalAuth, async (req, res) => {
  try {
    const { fileId } = req.body;
    if (!fileId) return res.status(400).json({ error: 'fileId is required' });

    const file = prepareGet('SELECT * FROM files WHERE id = ?', [fileId]);
    if (!file) return res.status(404).json({ error: 'File not found' });

    const imageBytes = fs.readFileSync(file.file_path);
    const pdfDoc = await PDFDocument.create();

    let image;
    if (file.mime_type === 'image/png') {
      image = await pdfDoc.embedPng(imageBytes);
    } else if (file.mime_type === 'image/jpeg' || file.mime_type === 'image/jpg') {
      image = await pdfDoc.embedJpg(imageBytes);
    } else {
      const pngBytes = await sharp(imageBytes).png().toBuffer();
      image = await pdfDoc.embedPng(pngBytes);
    }

    const { width, height } = image.scale(1);
    const page = pdfDoc.addPage([width, height]);
    page.drawImage(image, { x: 0, y: 0, width, height });

    const pdfBytes = await pdfDoc.save();
    const outputName = file.original_name.replace(/\.[^.]+$/, '.pdf');
    const result = saveFileAndRecord(Buffer.from(pdfBytes), outputName, 'application/pdf', req.user?.id, fileId);

    res.json({ message: 'Image converted to PDF', file: result });
  } catch (error) {
    console.error('Image to PDF error:', error);
    res.status(500).json({ error: error.message || 'Conversion failed' });
  }
});

// POST /api/convert/text-to-pdf
router.post('/text-to-pdf', optionalAuth, async (req, res) => {
  try {
    const { fileId, text } = req.body;
    let content = text;
    let parentId = null;
    let originalName = 'document.pdf';

    if (fileId) {
      const file = prepareGet('SELECT * FROM files WHERE id = ?', [fileId]);
      if (!file) return res.status(404).json({ error: 'File not found' });
      content = fs.readFileSync(file.file_path, 'utf-8');
      parentId = fileId;
      originalName = file.original_name.replace(/\.[^.]+$/, '.pdf');
    }
    if (!content) return res.status(400).json({ error: 'No text content provided' });

    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontSize = 12;
    const margin = 50;
    const lineHeight = fontSize * 1.5;

    const lines = content.split('\n');
    let page = pdfDoc.addPage([612, 792]);
    let yPos = 792 - margin;

    for (const line of lines) {
      if (yPos < margin + lineHeight) {
        page = pdfDoc.addPage([612, 792]);
        yPos = 792 - margin;
      }
      const words = line.split(' ');
      let currentLine = '';
      for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        const testWidth = font.widthOfTextAtSize(testLine, fontSize);
        if (testWidth > 612 - 2 * margin && currentLine) {
          page.drawText(currentLine, { x: margin, y: yPos, size: fontSize, font, color: rgb(0, 0, 0) });
          yPos -= lineHeight;
          currentLine = word;
          if (yPos < margin + lineHeight) {
            page = pdfDoc.addPage([612, 792]);
            yPos = 792 - margin;
          }
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) {
        page.drawText(currentLine, { x: margin, y: yPos, size: fontSize, font, color: rgb(0, 0, 0) });
      }
      yPos -= lineHeight;
    }

    const pdfBytes = await pdfDoc.save();
    const result = saveFileAndRecord(Buffer.from(pdfBytes), originalName, 'application/pdf', req.user?.id, parentId);
    res.json({ message: 'Text converted to PDF', file: result });
  } catch (error) {
    console.error('Text to PDF error:', error);
    res.status(500).json({ error: error.message || 'Conversion failed' });
  }
});

// POST /api/convert — universal upload+convert (tells client to use by-id)
router.post('/', optionalAuth, (req, res) => {
  res.status(400).json({ error: 'Upload the file first via /api/files/upload, then use /api/convert/by-id' });
});

// POST /api/convert/by-id — universal conversion by file ID
router.post('/by-id', optionalAuth, async (req, res) => {
  try {
    const { fileId, format } = req.body;
    if (!fileId || !format) return res.status(400).json({ error: 'fileId and format are required' });

    const file = prepareGet('SELECT * FROM files WHERE id = ?', [fileId]);
    if (!file) return res.status(404).json({ error: 'File not found' });

    const isImage = file.mime_type && file.mime_type.startsWith('image/');
    const isPdf = file.mime_type === 'application/pdf';
    const isText = file.mime_type && file.mime_type.startsWith('text/');

    // PDF → Text
    if (isPdf && format === 'txt') {
      const dataBuffer = fs.readFileSync(file.file_path);
      const data = await pdfParse(dataBuffer);
      const textBuffer = Buffer.from(data.text, 'utf-8');
      const outputName = file.original_name.replace('.pdf', '.txt');
      const result = saveFileAndRecord(textBuffer, outputName, 'text/plain', req.user?.id, fileId);
      return res.json({ message: 'PDF converted to text', file: result });
    }

    // PDF → Image
    if (isPdf && ['png', 'jpg', 'jpeg', 'webp'].includes(format)) {
      const dataBuffer = fs.readFileSync(file.file_path);
      const data = await pdfParse(dataBuffer);
      const textPreview = (data.text || 'PDF Content').substring(0, 500);
      const width = 816, height = 1056;
      const lines = textPreview.split('\n').slice(0, 35);
      const tspans = lines.map((line, i) =>
        `<tspan x="40" dy="${i === 0 ? 0 : 18}">${escapeXml(line.substring(0, 90))}</tspan>`
      ).join('');
      const svgContent = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        <rect width="100%" height="100%" fill="white"/>
        <text x="40" y="60" font-family="sans-serif" font-size="13" fill="#333">${tspans}</text>
      </svg>`;
      const outputFormat = format === 'jpg' ? 'jpeg' : format;
      const imageBuffer = await sharp(Buffer.from(svgContent)).toFormat(outputFormat, { quality: 90 }).toBuffer();
      const mimeType = `image/${outputFormat === 'jpeg' ? 'jpeg' : format}`;
      const outputName = file.original_name.replace(/\.[^.]+$/, `.${format}`);
      const result = saveFileAndRecord(imageBuffer, outputName, mimeType, req.user?.id, fileId);
      return res.json({ message: `PDF converted to ${format.toUpperCase()}`, file: result });
    }

    // Image → PDF
    if (isImage && format === 'pdf') {
      const imageBytes = fs.readFileSync(file.file_path);
      const pdfDoc = await PDFDocument.create();
      let image;
      if (file.mime_type === 'image/png') {
        image = await pdfDoc.embedPng(imageBytes);
      } else if (file.mime_type === 'image/jpeg' || file.mime_type === 'image/jpg') {
        image = await pdfDoc.embedJpg(imageBytes);
      } else {
        const pngBytes = await sharp(imageBytes).png().toBuffer();
        image = await pdfDoc.embedPng(pngBytes);
      }
      const { width: w, height: h } = image.scale(1);
      const page = pdfDoc.addPage([w, h]);
      page.drawImage(image, { x: 0, y: 0, width: w, height: h });
      const pdfBytes = await pdfDoc.save();
      const outputName = file.original_name.replace(/\.[^.]+$/, '.pdf');
      const result = saveFileAndRecord(Buffer.from(pdfBytes), outputName, 'application/pdf', req.user?.id, fileId);
      return res.json({ message: 'Image converted to PDF', file: result });
    }

    // Image → Image (PNG↔JPG↔WEBP)
    if (isImage && ['png', 'jpg', 'jpeg', 'webp'].includes(format)) {
      const imageBytes = fs.readFileSync(file.file_path);
      const outputFormat = format === 'jpg' ? 'jpeg' : format;
      const imageBuffer = await sharp(imageBytes).toFormat(outputFormat, { quality: 90 }).toBuffer();
      const mimeType = `image/${outputFormat === 'jpeg' ? 'jpeg' : format}`;
      const outputName = file.original_name.replace(/\.[^.]+$/, `.${format}`);
      const result = saveFileAndRecord(imageBuffer, outputName, mimeType, req.user?.id, fileId);
      return res.json({ message: `Image converted to ${format.toUpperCase()}`, file: result });
    }

    // Text → PDF
    if (isText && format === 'pdf') {
      const content = fs.readFileSync(file.file_path, 'utf-8');
      const pdfDoc = await PDFDocument.create();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const fontSize = 12, margin = 50, lineHeight = fontSize * 1.5;
      const textLines = content.split('\n');
      let page = pdfDoc.addPage([612, 792]);
      let yPos = 792 - margin;
      for (const line of textLines) {
        if (yPos < margin + lineHeight) { page = pdfDoc.addPage([612, 792]); yPos = 792 - margin; }
        page.drawText(line.substring(0, 100), { x: margin, y: yPos, size: fontSize, font, color: rgb(0, 0, 0) });
        yPos -= lineHeight;
      }
      const pdfBytes = await pdfDoc.save();
      const outputName = file.original_name.replace(/\.[^.]+$/, '.pdf');
      const result = saveFileAndRecord(Buffer.from(pdfBytes), outputName, 'application/pdf', req.user?.id, fileId);
      return res.json({ message: 'Text converted to PDF', file: result });
    }

    res.status(400).json({ error: `Unsupported conversion: ${file.mime_type} → ${format}` });
  } catch (error) {
    console.error('Conversion error:', error);
    res.status(500).json({ error: error.message || 'Conversion failed' });
  }
});

function escapeXml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

module.exports = router;
