'use strict';

const fs = require('fs');
const path = require('path');

// Kept inside the folder of a series (or film): character names, genders and fixed terms,
// so every episode, and every later run, translates them the same way. Plain JSON, meant to be edited.
const NOTES_FILE = 'subtitle-glossary.json';
const ABOUT = 'Series notes for srt-translate. Edit freely: your entries win over what the tool learns. One section per target language.';

/** Notes for a folder: its own file, else the parent's (a show folder shared by its season folders). */
function findNotes(dir) {
  const own = path.join(dir, NOTES_FILE);
  if (fs.existsSync(own)) return own;
  const parent = path.join(path.dirname(path.resolve(dir)), NOTES_FILE);
  return parent !== path.resolve(own) && fs.existsSync(parent) ? parent : null;
}

/** "--glossary" accepts a file or a folder. */
function notesPath(p) {
  const stat = fs.statSync(p, {throwIfNoEntry: false});
  return (stat && stat.isDirectory()) || (!stat && !path.extname(p)) ? path.join(p, NOTES_FILE) : p;
}

function readNotes(file) {
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch (err) {
    if (err.code === 'ENOENT') return {};
    throw new Error(`${file} is not valid JSON (${err.message}). Fix or delete it.`);
  }
}

/** Per-target view of a notes file, in the shape the pipeline mutates: {he: {...}|null, ru: ...}. */
function loadNotes(file, targets) {
  const data = file ? readNotes(file) : {};
  // Either {he: {...}, ru: {...}} or one flat glossary that applies to every target.
  const flat = data.characters || data.terms ? data : null;
  return Object.fromEntries(targets.map(t => [t, flat || data[t] || null]));
}

function countNotes(file) {
  const data = readNotes(file);
  const sections = data.characters || data.terms ? [data] : Object.values(data).filter(v => v && typeof v === 'object');
  return {
    characters: sections.reduce((n, s) => n + (s.characters || []).length, 0),
    terms: sections.reduce((n, s) => n + (s.terms || []).length, 0),
  };
}

/** Write the per-target glossary back, keeping sections of other languages already in the file. */
function saveNotes(file, glossary) {
  const filled = Object.entries(glossary).filter(([, v]) => v);
  if (!filled.length) return false;
  let data = readNotes(file);
  if (data.characters || data.terms) data = {}; // flat file: now stored per language
  const next = {_about: ABOUT, ...data, ...Object.fromEntries(filled)};
  const text = JSON.stringify(next, null, 2);
  try { if (fs.readFileSync(file, 'utf8') === text) return false; } catch { /* new file */ }
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, text, 'utf8');
  return true;
}

module.exports = {NOTES_FILE, findNotes, notesPath, loadNotes, countNotes, saveNotes};
