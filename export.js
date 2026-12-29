const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const fs = require('fs');

initializeApp({
  credential: applicationDefault()
});

const db = getFirestore();

async function exportAllCollections() {
  try {
    console.log("🔍 Récupération de la liste de toutes les collections...");
    
    // Récupère automatiquement la liste de toutes les collections principales
    const collections = await db.listCollections();
    
    if (collections.length === 0) {
      console.log("⚠️ Aucune collection trouvée dans cette base de données.");
      return;
    }

    for (const collection of collections) {
      const collectionName = collection.id;
      console.log(`➡️ Exportation de la collection : ${collectionName}`);

      const snapshot = await collection.get();
      const data = {};

      snapshot.forEach(doc => {
        data[doc.id] = doc.data();
      });

      // Écriture du fichier JSON pour chaque collection trouvée
      const fileName = `${collectionName}_export.json`;
      fs.writeFileSync(fileName, JSON.stringify(data, null, 2), 'utf8');
      console.log(`✅ [SUCCÈS] ${Object.keys(data).length} document(s) exporté(s) vers ${fileName}`);
    }

    console.log("\n🎉 Exportation de toutes les collections terminée avec succès !");
  } catch (error) {
    console.error("❌ [ERREUR lors de l'exportation] :", error);
  }
}

exportAllCollections();