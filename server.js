const express = require('express');
const neo4j = require('neo4j-driver');
const path = require('path');
const app = express();

const uri = process.env.NEO4J_URI;
const user = process.env.NEO4J_USER;
const password = process.env.NEO4J_PASSWORD; 

const driver = neo4j.driver(uri, neo4j.auth.basic(user, password));

driver.verifyConnectivity()
    .then(() => console.log("✅ POŁĄCZENIE Z NEO4J OK! Aplikacja w trybie READ-ONLY."))
    .catch(error => console.error("❌ BŁĄD POŁĄCZENIA:", error));

app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));

app.get('/', async (req, res) => {
    const searchText = req.query.actor || 'Fishburne'; 
    const session = driver.session();
    
    console.log(`🔍 Zapytanie o: "${searchText}"`);

    try {
        const result = await session.run(
            `MATCH (p1:Person)
             WHERE toLower(p1.name) CONTAINS toLower($search)
             MATCH (p1)-[:ACTED_IN]->(m:Movie)<-[:ACTED_IN]-(p2:Person)
             WHERE p1 <> p2
             RETURN p1.name AS actor, collect(DISTINCT m.title) AS movies, collect(DISTINCT p2.name) AS coStars
             LIMIT 10`,
            { search: searchText }
        );

        const data = result.records.map(record => ({
            actor: record.get('actor'),
            movies: record.get('movies'),
            coStars: record.get('coStars')
        }));
        
        res.render('index', { 
            data: data, 
            actorName: searchText 
        });

    } catch (e) {
        console.error("BŁĄD:", e);
        res.render('index', { data: [], actorName: searchText, error: e.message });
    } finally {
        await session.close();
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Aplikacja działa na http://localhost:${PORT}`));