const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { prepareGet, prepareAll, prepareRun } = require('../db');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', process.env.UPLOAD_DIR || './uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    'application/pdf',
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
    'text/plain', 'text/csv',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ];
  cb(null, allowedTypes.includes(file.mimetype));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 52428800 }
});

// POST /api/files/upload
router.post('/upload', optionalAuth, upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const fileId = uuidv4();
    prepareRun(
      `INSERT INTO files (id, user_id, original_name, stored_name, mime_type, size, file_path, type)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'upload')`,
      [fileId, req.user?.id || null, req.file.originalname, req.file.filename, req.file.mimetype, req.file.size, req.file.path]
    );

    res.status(201).json({
      id: fileId,
      name: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
      message: 'File uploaded successfully'
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'File upload failed' });
  }
});

// POST /api/files/upload-multiple
router.post('/upload-multiple', optionalAuth, upload.array('files', 20), (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const results = [];
    for (const file of req.files) {
      const fileId = uuidv4();
      prepareRun(
        `INSERT INTO files (id, user_id, original_name, stored_name, mime_type, size, file_path, type)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'upload')`,
        [fileId, req.user?.id || null, file.originalname, file.filename, file.mimetype, file.size, file.path]
      );
      results.push({ id: fileId, name: file.originalname, size: file.size });
    }

    res.status(201).json({ files: results, message: `${results.length} files uploaded` });
  } catch (error) {
    console.error('Multi-upload error:', error);
    res.status(500).json({ error: 'File upload failed' });
  }
});

// GET /api/files/:id/download
router.get('/:id/download', (req, res) => {
  try {
    const file = prepareGet('SELECT * FROM files WHERE id = ?', [req.params.id]);
    if (!file) return res.status(404).json({ error: 'File not found' });
    if (!fs.existsSync(file.file_path)) return res.status(404).json({ error: 'File not found on disk' });

    res.setHeader('Content-Disposition', `attachment; filename="${file.original_name}"`);
    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.sendFile(path.resolve(file.file_path));
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: 'File download failed' });
  }
});

// GET /api/files/:id/preview
router.get('/:id/preview', (req, res) => {
  try {
    const file = prepareGet('SELECT * FROM files WHERE id = ?', [req.params.id]);
    if (!file) return res.status(404).json({ error: 'File not found' });
    if (!fs.existsSync(file.file_path)) return res.status(404).json({ error: 'File not found on disk' });

    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${file.original_name}"`);
    res.sendFile(path.resolve(file.file_path));
  } catch (error) {
    console.error('Preview error:', error);
    res.status(500).json({ error: 'File preview failed' });
  }
});

// GET /api/files
router.get('/', optionalAuth, (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    const files = prepareAll(
      'SELECT id, original_name, mime_type, size, type, created_at FROM files WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ files });
  } catch (error) {
    console.error('List files error:', error);
    res.status(500).json({ error: 'Failed to list files' });
  }
});

// DELETE /api/files/:id
router.delete('/:id', optionalAuth, (req, res) => {
  try {
    const file = prepareGet('SELECT * FROM files WHERE id = ?', [req.params.id]);
    if (!file) return res.status(404).json({ error: 'File not found' });

    if (fs.existsSync(file.file_path)) fs.unlinkSync(file.file_path);
    prepareRun('DELETE FROM files WHERE id = ?', [req.params.id]);

    res.json({ message: 'File deleted successfully' });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ error: 'File deletion failed' });
  }
});

module.exports = router;
