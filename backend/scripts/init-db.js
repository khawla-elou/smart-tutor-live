const fs = require('fs');
const path = require('path');

// Charger dotenv avant pool
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function initDatabase() {
  try {
    console.log('🔄 Initialisation de la base de données...');
    
    // Lire le fichier SQL
    const sqlPath = path.join(__dirname, '..', 'src', 'config', 'database.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    
    // Exécuter le script SQL
    await pool.query(sql);
    
    console.log('✅ Base de données initialisée avec succès !');
    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('❌ Erreur lors de l\'initialisation:', err.message);
    await pool.end();
    process.exit(1);
  }
}

initDatabase();
