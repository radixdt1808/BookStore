'use strict';

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const app = require('./app');
const { sequelize } = require('./models');
const { ensureDatabaseExists } = require('./utils/ensureDatabase');

const PORT = Number(process.env.PORT) || 3000;
const UPLOAD_DIR = path.join(__dirname, '../uploads');

async function main() {
  if (!process.env.JWT_SECRET) {
    console.error('Missing JWT_SECRET in environment');
    process.exit(1);
  }

  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }

  await ensureDatabaseExists();
  await sequelize.authenticate();

  // syncs models to mysql (alter on in dev, off in production)
  if (process.env.NODE_ENV !== 'production') {
    await sequelize.sync({ alter: true });
  } else {
    await sequelize.sync();
  }

  app.listen(PORT, () => {
    console.log('BookStore API listening on port ' + PORT);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
