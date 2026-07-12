import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let db = null;
let useJsonFallback = false;
const JSON_DB_FILE = path.join(__dirname, 'messages.json');

/**
 * Initializes the database (SQLite or JSON fallback)
 */
export async function initDb() {
  try {
    const { open } = await import('sqlite');
    const sqlite3 = await import('sqlite3');
    
    db = await open({
      filename: path.join(__dirname, 'chat.db'),
      driver: sqlite3.default.Database
    });

    await db.exec(`
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        text TEXT NOT NULL,
        timestamp TEXT NOT NULL
      )
    `);
    console.log('Successfully connected to SQLite database chat.db');
  } catch (error) {
    console.warn('Failed to initialize SQLite, falling back to JSON file database:', error.message);
    useJsonFallback = true;
    if (!fs.existsSync(JSON_DB_FILE)) {
      fs.writeFileSync(JSON_DB_FILE, JSON.stringify([]));
    }
  }
}

/**
 * Saves a new message to the database
 * @param {string} username 
 * @param {string} text 
 * @returns {Promise<object>} The created message object
 */
export async function saveMessage(username, text) {
  const timestamp = new Date().toISOString();
  if (useJsonFallback) {
    let data = [];
    try {
      data = JSON.parse(fs.readFileSync(JSON_DB_FILE, 'utf8'));
    } catch (e) {
      data = [];
    }
    const newMessage = {
      id: data.length > 0 ? data[data.length - 1].id + 1 : 1,
      username,
      text,
      timestamp
    };
    data.push(newMessage);
    fs.writeFileSync(JSON_DB_FILE, JSON.stringify(data, null, 2));
    return newMessage;
  } else {
    const result = await db.run(
      'INSERT INTO messages (username, text, timestamp) VALUES (?, ?, ?)',
      [username, text, timestamp]
    );
    return {
      id: result.lastID,
      username,
      text,
      timestamp
    };
  }
}

/**
 * Retrieves message history
 * @param {number} limit 
 * @returns {Promise<Array>} List of messages
 */
export async function getMessages(limit = 100) {
  if (useJsonFallback) {
    try {
      const data = JSON.parse(fs.readFileSync(JSON_DB_FILE, 'utf8'));
      return data.slice(-limit);
    } catch (e) {
      return [];
    }
  } else {
    // Sort ascending so old messages are loaded first in UI
    return await db.all('SELECT * FROM messages ORDER BY timestamp ASC LIMIT ?', [limit]);
  }
}
