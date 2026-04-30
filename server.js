/**
 * Hauptserver-Datei für Drucker-Server
 */
const express = require('express');
const cors = require('cors');
const { initializeOrderCounter } = require('./src/services/orderCounter');

// Import der Routen
const orderRoutes = require('./src/routes/orderRoutes');
const reportRoutes = require('./src/routes/reportRoutes');

// Server initialisieren
const app = express();
const port = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Bestellzähler initialisieren
initializeOrderCounter();

// Routen einbinden
app.use('/', orderRoutes);
app.use('/reports', reportRoutes);

// Fallback-Route für nicht gefundene Endpunkte
app.use((req, res) => {
    res.status(404).json({ 
        success: false, 
        message: 'Endpoint nicht gefunden' 
    });
});

// Fehlerbehandlung
app.use((err, req, res, next) => {
    console.error('Serverfehler:', err);
    res.status(500).json({ 
        success: false, 
        message: 'Interner Serverfehler',
        error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

// Server starten
app.listen(port, () => {
    console.log(`Drucker-Server läuft auf Port ${port}`);
    console.log(`Hinweis: Wenn dieses Fenster geschlossen wird, funktioniert der Drucker nicht mehr.`);
});