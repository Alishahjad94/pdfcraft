const express = require('express');
const { PDFDocument, StandardFonts, rgb, degrees, grayscale } = require('pdf-lib');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { prepareGet, prepareRun } = require('../db');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();
const uploadDir = path.join(__dirname, '..', process.env.UPLOAD_DIR || './uploads');

// Helper: read PDF from file ID
async function getPdfFromFileId(fileId) {
  const file = prepareGet('SELECT * FROM files WHERE id = ?', [fileId]);
  if (!file) throw new Error('File not found');
  if (!fs.existsSync(file.file_path)) throw new Error('File not found on disk');
  const bytes = fs.readFileSync(file.file_path);
  const pdfDoc = await PDFDocument.load(bytes);
  return { file, pdfDoc };
}

// Helper: save processed PDF
function savePdfAndRecord(pdfBytes, originalName, userId, parentId, suffix) {
  const storedName = `${uuidv4()}.pdf`;
  const filePath = path.join(uploadDir, storedName);
  fs.writeFileSync(filePath, pdfBytes);

  const fileId = uuidv4();
  const newName = originalName.replace('.pdf', `_${suffix}.pdf`);

  prepareRun(
    `INSERT INTO files (id, user_id, original_name, stored_name, mime_type, size, file_path, type, parent_file_id)
     VALUES (?, ?, ?, ?, 'application/pdf', ?, ?, 'processed', ?)`,
    [fileId, userId, newName, storedName, pdfBytes.length, filePath, parentId]
  );

  return { id: fileId, name: newName, size: pdfBytes.length };
}

// POST /api/pdf/edit-text — Visual text editor (white-out + redraw)
router.post('/edit-text', optionalAuth, async (req, res) => {
  try {
    const { fileId, edits } = req.body;
    if (!fileId || !edits || !Array.isArray(edits) || edits.length === 0) {
      return res.status(400).json({ error: 'fileId and edits array are required' });
    }

    const { file, pdfDoc } = await getPdfFromFileId(fileId);
    const pages = pdfDoc.getPages();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

    for (const edit of edits) {
      const pageIndex = (edit.page || 1) - 1;
      if (pageIndex < 0 || pageIndex >= pages.length) continue;
      const page = pages[pageIndex];

      if (edit.type === 'replace') {
        // Draw white rectangle to cover original text
        page.drawRectangle({
          x: edit.x - 1,
          y: edit.y - 2,
          width: edit.width || 200,
          height: edit.height || 16,
          color: rgb(1, 1, 1), // White
          borderWidth: 0,
        });

        // Draw new text
        if (edit.newText) {
          page.drawText(edit.newText, {
            x: edit.x,
            y: edit.y,
            size: edit.fontSize || 12,
            font,
            color: rgb(0, 0, 0),
          });
        }
      } else if (edit.type === 'add') {
        // Add new text at position
        page.drawText(edit.text || '', {
          x: edit.x || 50,
          y: edit.y || 50,
          size: edit.fontSize || 12,
          font,
          color: rgb(0, 0, 0),
        });
      }
    }

    const pdfBytes = await pdfDoc.save();
    const result = savePdfAndRecord(pdfBytes, file.original_name, req.user?.id, fileId, 'edited');
    res.json({ message: 'PDF text edited successfully', file: result });
  } catch (error) {
    console.error('PDF edit-text error:', error);
    res.status(500).json({ error: error.message || 'PDF text editing failed' });
  }
});

// POST /api/pdf/edit
router.post('/edit', optionalAuth, async (req, res) => {
  try {
    const { fileId, edits } = req.body;
    if (!fileId || !edits || !Array.isArray(edits)) {
      return res.status(400).json({ error: 'fileId and edits array are required' });
    }

    const { file, pdfDoc } = await getPdfFromFileId(fileId);
    const pages = pdfDoc.getPages();

    const fontMap = {
      'Helvetica': StandardFonts.Helvetica,
      'HelveticaBold': StandardFonts.HelveticaBold,
      'TimesRoman': StandardFonts.TimesRoman,
      'TimesRomanBold': StandardFonts.TimesRomanBold,
      'Courier': StandardFonts.Courier,
      'CourierBold': StandardFonts.CourierBold,
    };

    for (const edit of edits) {
      const pageIndex = (edit.page || 1) - 1;
      if (pageIndex < 0 || pageIndex >= pages.length) continue;

      const page = pages[pageIndex];
      const fontKey = fontMap[edit.fontName] || StandardFonts.Helvetica;
      const font = await pdfDoc.embedFont(fontKey);
      const color = edit.color ? rgb(edit.color.r || 0, edit.color.g || 0, edit.color.b || 0) : rgb(0, 0, 0);

      page.drawText(edit.text || '', {
        x: edit.x || 50,
        y: edit.y || 50,
        size: edit.fontSize || 12,
        font,
        color,
      });
    }

    const pdfBytes = await pdfDoc.save();
    const result = savePdfAndRecord(pdfBytes, file.original_name, req.user?.id, fileId, 'edited');
    res.json({ message: 'PDF edited successfully', file: result });
  } catch (error) {
    console.error('PDF edit error:', error);
    res.status(500).json({ error: error.message || 'PDF editing failed' });
  }
});

// POST /api/pdf/merge
router.post('/merge', optionalAuth, async (req, res) => {
  try {
    const { fileIds } = req.body;
    if (!fileIds || !Array.isArray(fileIds) || fileIds.length < 2) {
      return res.status(400).json({ error: 'At least 2 file IDs are required' });
    }

    const mergedPdf = await PDFDocument.create();
    for (const fid of fileIds) {
      const { pdfDoc } = await getPdfFromFileId(fid);
      const copiedPages = await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
      copiedPages.forEach(page => mergedPdf.addPage(page));
    }

    const pdfBytes = await mergedPdf.save();
    const result = savePdfAndRecord(pdfBytes, 'merged_document.pdf', req.user?.id, fileIds[0], 'merged');
    res.json({ message: 'PDFs merged successfully', file: result });
  } catch (error) {
    console.error('Merge error:', error);
    res.status(500).json({ error: error.message || 'PDF merge failed' });
  }
});

// POST /api/pdf/split
router.post('/split', optionalAuth, async (req, res) => {
  try {
    const { fileId, ranges } = req.body;
    if (!fileId || !ranges || !Array.isArray(ranges)) {
      return res.status(400).json({ error: 'fileId and ranges array are required' });
    }

    const { file, pdfDoc } = await getPdfFromFileId(fileId);
    const results = [];

    for (let i = 0; i < ranges.length; i++) {
      const range = ranges[i];
      const start = (range.start || 1) - 1;
      const end = (range.end || range.start) - 1;

      const newPdf = await PDFDocument.create();
      const pageIndices = [];
      for (let p = start; p <= end && p < pdfDoc.getPageCount(); p++) {
        pageIndices.push(p);
      }
      const copiedPages = await newPdf.copyPages(pdfDoc, pageIndices);
      copiedPages.forEach(page => newPdf.addPage(page));

      const pdfBytes = await newPdf.save();
      const result = savePdfAndRecord(pdfBytes, file.original_name, req.user?.id, fileId, `split_${i + 1}`);
      results.push(result);
    }

    res.json({ message: 'PDF split successfully', files: results });
  } catch (error) {
    console.error('Split error:', error);
    res.status(500).json({ error: error.message || 'PDF split failed' });
  }
});

// POST /api/pdf/compress
router.post('/compress', optionalAuth, async (req, res) => {
  try {
    const { fileId } = req.body;
    if (!fileId) return res.status(400).json({ error: 'fileId is required' });

    const { file, pdfDoc } = await getPdfFromFileId(fileId);
    const compressedPdf = await PDFDocument.create();
    const copiedPages = await compressedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
    copiedPages.forEach(page => compressedPdf.addPage(page));

    const pdfBytes = await compressedPdf.save({ useObjectStreams: true, addDefaultPage: false });
    const result = savePdfAndRecord(pdfBytes, file.original_name, req.user?.id, fileId, 'compressed');
    const compressionRatio = ((1 - pdfBytes.length / file.size) * 100).toFixed(1);

    res.json({ message: 'PDF compressed', file: result, originalSize: file.size, compressedSize: pdfBytes.length, compressionRatio: `${compressionRatio}%` });
  } catch (error) {
    console.error('Compress error:', error);
    res.status(500).json({ error: error.message || 'PDF compression failed' });
  }
});

// POST /api/pdf/rearrange
router.post('/rearrange', optionalAuth, async (req, res) => {
  try {
    const { fileId, pageOrder } = req.body;
    if (!fileId || !pageOrder || !Array.isArray(pageOrder)) {
      return res.status(400).json({ error: 'fileId and pageOrder array are required' });
    }

    const { file, pdfDoc } = await getPdfFromFileId(fileId);
    const newPdf = await PDFDocument.create();
    const zeroIndexed = pageOrder.map(p => p - 1);
    const copiedPages = await newPdf.copyPages(pdfDoc, zeroIndexed);
    copiedPages.forEach(page => newPdf.addPage(page));

    const pdfBytes = await newPdf.save();
    const result = savePdfAndRecord(pdfBytes, file.original_name, req.user?.id, fileId, 'rearranged');
    res.json({ message: 'Pages rearranged', file: result });
  } catch (error) {
    console.error('Rearrange error:', error);
    res.status(500).json({ error: error.message || 'PDF rearrange failed' });
  }
});

// POST /api/pdf/watermark
router.post('/watermark', optionalAuth, async (req, res) => {
  try {
    const { fileId, text, opacity, fontSize, rotation } = req.body;
    if (!fileId || !text) return res.status(400).json({ error: 'fileId and text are required' });

    const { file, pdfDoc } = await getPdfFromFileId(fileId);
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const pages = pdfDoc.getPages();

    for (const page of pages) {
      const { width, height } = page.getSize();
      const textWidth = font.widthOfTextAtSize(text, fontSize || 50);
      page.drawText(text, {
        x: (width - textWidth) / 2,
        y: height / 2,
        size: fontSize || 50,
        font,
        color: grayscale(0.75),
        opacity: opacity || 0.3,
        rotate: degrees(rotation || -45),
      });
    }

    const pdfBytes = await pdfDoc.save();
    const result = savePdfAndRecord(pdfBytes, file.original_name, req.user?.id, fileId, 'watermarked');
    res.json({ message: 'Watermark added', file: result });
  } catch (error) {
    console.error('Watermark error:', error);
    res.status(500).json({ error: error.message || 'Watermark failed' });
  }
});

// POST /api/pdf/add-signature
router.post('/add-signature', optionalAuth, async (req, res) => {
  try {
    const { fileId, signatureFileId, page, x, y, width, height } = req.body;
    if (!fileId || !signatureFileId) return res.status(400).json({ error: 'fileId and signatureFileId required' });

    const { file, pdfDoc } = await getPdfFromFileId(fileId);
    const sigFile = prepareGet('SELECT * FROM files WHERE id = ?', [signatureFileId]);
    if (!sigFile) return res.status(404).json({ error: 'Signature file not found' });

    const sigBytes = fs.readFileSync(sigFile.file_path);
    const sigImage = sigFile.mime_type === 'image/png'
      ? await pdfDoc.embedPng(sigBytes)
      : await pdfDoc.embedJpg(sigBytes);

    const pages = pdfDoc.getPages();
    const pageIndex = (page || 1) - 1;
    if (pageIndex >= 0 && pageIndex < pages.length) {
      pages[pageIndex].drawImage(sigImage, { x: x || 50, y: y || 50, width: width || 150, height: height || 50 });
    }

    const pdfBytes = await pdfDoc.save();
    const result = savePdfAndRecord(pdfBytes, file.original_name, req.user?.id, fileId, 'signed');
    res.json({ message: 'Signature added', file: result });
  } catch (error) {
    console.error('Signature error:', error);
    res.status(500).json({ error: error.message || 'Adding signature failed' });
  }
});

// GET /api/pdf/:id/info
router.get('/:id/info', async (req, res) => {
  try {
    const { pdfDoc } = await getPdfFromFileId(req.params.id);
    const pages = pdfDoc.getPages();
    const pageInfos = pages.map((page, i) => ({
      pageNumber: i + 1,
      width: page.getWidth(),
      height: page.getHeight(),
    }));

    res.json({
      pageCount: pages.length,
      title: pdfDoc.getTitle() || null,
      author: pdfDoc.getAuthor() || null,
      pages: pageInfos
    });
  } catch (error) {
    console.error('PDF info error:', error);
    res.status(500).json({ error: error.message || 'Failed to get PDF info' });
  }
});

module.exports = router;
