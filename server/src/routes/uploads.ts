// @ts-nocheck
import { Router } from 'express';
import { upload } from '../lib/storage';

const router = Router();

router.post('/', upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }
  res.json({ url: `/uploads/${req.file.filename}` });
});

export default router;
