import { getShift } from '../models/shift.model.js';
import * as Holiday from '../models/holiday.model.js';
import { getOffice } from '../models/office.model.js';

// Shift timing aur weekly off
export async function shift(req, res) {
  res.json((await getShift()) ?? null);
}

// Saari holidays (date ke hisaab se)
export async function holidays(req, res) {
  res.json(await Holiday.findAll());
}

// Office ka location aur radius, app mein distance pehle se dikhane ke liye
export async function office(req, res) {
  res.json((await getOffice()) ?? null);
}