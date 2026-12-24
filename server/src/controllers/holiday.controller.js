import * as Holiday from '../models/holiday.model.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export async function list(req, res) {
  res.json(await Holiday.findAll());
}

export async function add(req, res) {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const date = typeof req.body?.date === 'string' ? req.body.date.trim() : '';

  if (!name) return res.status(400).json({ message: 'Holiday name is required' });
  if (!DATE_PATTERN.test(date)) return res.status(400).json({ message: 'Date must be in YYYY-MM-DD format' });

  try {
    const id = await Holiday.create(name, date);
    res.status(201).json({ id, name, date });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'A holiday already exists on this date' });
    }
    throw err;
  }
}

export async function remove(req, res) {
  const found = await Holiday.remove(req.params.id);
  if (!found) return res.status(404).json({ message: 'Holiday not found' });
  res.json({ ok: true });
}