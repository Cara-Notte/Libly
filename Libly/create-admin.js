/* Create an admin account: npm run create-admin */
const readline = require('readline/promises');
const { getPool } = require('./db');
const { hashPassword, audit } = require('./security');
const check = require('./validate');

async function main() {
  const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const username = check.username(await prompt.question('Username: '));
    const password = check.newPassword(await prompt.question('Password (at least 8 characters, shown as you type): '), username);
    const [{ insertId }] = await getPool().query(
      "INSERT INTO users (username, password_hash, role) VALUES (?, ?, 'admin')", [username, await hashPassword(password)]
    );
    await audit(insertId, 'admin.created', 'user', insertId);
    console.log(`${username} is now an admin. Sign in at the Libly website.`);
  } catch (error) {
    console.error(error.code === 'ER_DUP_ENTRY' ? 'That username is taken.' : error.message);
    process.exitCode = 1;
  } finally {
    prompt.close();
    await getPool().end();
  }
}

main();
