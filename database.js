
const Database = require('better-sqlite3');

const db = new Database('users.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// プロフィール画像の保存先カラムを追加
const columns = db.pragma('table_info(users)');

if (!columns.some(column => column.name === 'profile_image')) {
  db.exec(`
    ALTER TABLE users
    ADD COLUMN profile_image TEXT
  `);
}

module.exports = db;

