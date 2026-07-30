const sqlite3 = require('../server/node_modules/sqlite3');
const { open } = require('../server/node_modules/sqlite');
const path = require('path');
const readline = require('readline');

const dbPath = path.resolve(__dirname, '../server/database.db');

async function runQuery(sql) {
  const db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  try {
    const results = await db.all(sql);
    console.log('\n--- Query Results ---');
    console.table(results);
    console.log(`Total rows: ${results.length}\n`);
  } catch (err) {
    console.error('\nSQL Error:', err.message, '\n');
  } finally {
    await db.close();
  }
}

async function startREPL() {
  const db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  console.log('--- eBondhu SQLite Interactive Terminal ---');
  console.log('Type your SQL queries (e.g., SELECT * FROM users;) or "exit" to quit.\n');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: 'SQL> '
  });

  rl.prompt();

  rl.on('line', async (line) => {
    const input = line.trim();
    if (input.toLowerCase() === 'exit' || input.toLowerCase() === 'quit') {
      await db.close();
      rl.close();
      process.exit(0);
    }

    if (input) {
      try {
        const results = await db.all(input);
        console.table(results);
      } catch (err) {
        console.error('Error:', err.message);
      }
    }
    rl.prompt();
  });
}

const args = process.argv.slice(2);
if (args.length > 0) {
  runQuery(args.join(' '));
} else {
  startREPL();
}
