const express = require('express');
const fs = require('fs');
const { exec } = require('child_process');
const sqlite3 = require('sqlite3');
const crypto = require('crypto');
const https = require('https');

const app = express();
const db = new sqlite3.Database('shop.db');
const apiKey = 'sk_live_abcdef123456';
const agent = new https.Agent({ rejectUnauthorized: false });

app.get('/download', (req, res) => {
  const name = req.query.file;
  fs.readFile('/srv/uploads/' + name, (err, data) => res.send(data));
});

app.get('/ping', (req, res) => {
  const host = req.query.host;
  exec(`ping -c 1 ${host}`, (err, out) => res.send(out));
});

app.get('/hello', (req, res) => {
  const user = req.query.name;
  res.send(`<h1>Hello ${user}</h1>`);
});

app.get('/calc', (req, res) => {
  const expr = req.query.expr;
  res.send(String(eval(expr)));
});

app.get('/user', (req, res) => {
  const id = req.query.id;
  db.get(`SELECT name, email FROM users WHERE id = ${id}`, (err, row) => res.json(row));
});

app.get('/search', (req, res) => {
  const term = req.query.q;
  const sql = "SELECT * FROM products WHERE name LIKE '%" + term + "%'";
  db.all(sql, (err, rows) => res.json(rows));
});

app.post('/login', (req, res) => {
  res.json({ hash: crypto.createHash('md5').update(req.body.password || '').digest('hex') });
});

app.get('/reset', (req, res) => {
  const resetToken = Math.random().toString(36).slice(2);
  res.json({ resetToken });
});

app.get('/next', (req, res) => {
  res.redirect(req.query.next);
});

app.listen(3000);
