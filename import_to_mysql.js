const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

// Configuration de votre connexion MySQL
const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'nom_de_votre_base_mysql' // Remplacez par le nom de votre base
};

async function importJsonToMysql() {
  const connection = await mysql.createConnection(dbConfig);
  console.log("Connecté à la base de données MySQL !");

  const files = fs.readdirSync(__dirname).filter(file => file.endsWith('_export.json'));

  for (const file of files) {
    const tableName = file.replace('_export.json', '');
    const filePath = path.join(__dirname, file);
    
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const documents = JSON.parse(fileContent);

    const docIds = Object.keys(documents);
    if (docIds.length === 0) {
      console.log(`⚠️ Le fichier ${file} est vide, ignoré.`);
      continue;
    }

    console.log(`\nTraitement de la table : ${tableName} (${docIds.length} documents)...`);

    // 1. Déterminer toutes les colonnes uniques
    const allColumns = new Set(['id']);
    docIds.forEach(docId => {
      const docData = documents[docId];
      if (docData && typeof docData === 'object') {
        Object.keys(docData).forEach(key => allColumns.add(key));
      }
    });

    const columnsArray = Array.from(allColumns);

    // 2. Création de la table MySQL
    const columnsDefinition = columnsArray.map(col => {
      if (col === 'id') return '`id` VARCHAR(255) PRIMARY KEY';
      return `\`${col}\` LONGTEXT`; 
    }).join(', ');

    const createTableQuery = `CREATE TABLE IF NOT EXISTS \`${tableName}\` (${columnsDefinition});`;
    await connection.query(createTableQuery);
    console.log(`✔ Table '${tableName}' vérifiée/créée.`);

    // 3. Insertion des données
    for (const docId of docIds) {
      const docData = documents[docId] || {};
      const rowData = { id: docId };

      columnsArray.forEach(col => {
        if (col !== 'id') {
          const val = docData[col];
          rowData[col] = (val !== undefined && val !== null) 
            ? (typeof val === 'object' ? JSON.stringify(val) : String(val)) 
            : null;
        }
      });

      const keys = Object.keys(rowData);
      const placeholders = keys.map(() => '?').join(', ');
      const escapedKeys = keys.map(k => `\`${k}\``).join(', ');
      const values = keys.map(k => rowData[k]);

      // Correction de la requête d'insertion
      const updates = keys.map(k => `\`${k}\` = VALUES(\`${k}\`)`).join(', ');
      const insertQuery = `INSERT INTO \`${tableName}\` (${escapedKeys}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${updates}`;

      try {
        await connection.query(insertQuery, values);
      } catch (err) {
        console.error(`Erreur d'insertion pour l'ID ${docId} dans ${tableName}:`, err.message);
      }
    }
    console.log(`✅ Données insérées pour la table '${tableName}'.`);
  }

  await connection.end();
  console.log("\n🎉 Importation de tous les fichiers JSON vers MySQL terminée !");
}

importJsonToMysql().catch(console.error);