/**
 * API-Routen für Bestellungen
 */
const express = require('express');
const router = express.Router();

// Service-Imports
const { readOrderCounter, incrementOrderNumber } = require('../services/orderCounter');
const { saveOrderToJSON } = require('../services/orderStorage');
const printerService = require('../services/printerService');

// Utility-Imports
const { formatTime, formatLieferung, generateSpeisenliste } = require('../utils/formatters');
const { calculateGesamtpreis } = require('../utils/calculators');

/**
 * GET /order-number
 * Liefert die aktuelle Bestellnummer zurück
 */
router.get('/order-number', (req, res) => {
    const data = readOrderCounter();
    res.json({ orderNumber: data.orderNumber });
});

/**
 * POST /print
 * Nimmt eine Bestellung entgegen und druckt sie
 */
router.post('/print', async (req, res) => {
    try {
        // Daten extrahieren
        const { auswahl, bestellung } = req.body;
        const { nr, speisen, gesamtpreis, discountRate, eingangszeit, abholzeit, liefergebuehr } = bestellung;

        // Daten formatieren
        const formattedSpeisen = generateSpeisenliste(speisen);
        const eingang = formatTime(new Date(eingangszeit));
        const abhol = formatTime(new Date(abholzeit));
        const summe = calculateGesamtpreis(gesamtpreis, discountRate, liefergebuehr);

        // Lieferdetails aufbereiten
        const lieferDetails = auswahl === 'Lieferung' ? formatLieferung(bestellung) : null;

        // Umsatzdaten speichern
        saveOrderToJSON({ auswahl, bestellung, timestamp: new Date().toISOString() });

        // Daten für den Druck vorbereiten
        const printData = {
            auswahl,
            bestellung,
            formattedSpeisen,
            eingang,
            abhol,
            summe,
            lieferDetails
        };

        // Druck durchführen
        const result = await printerService.printOrderReceipt(printData);

        if (result.success) {
            // Bestellnummer erhöhen
            incrementOrderNumber();
            res.json({ success: true });
        } else {
            res.status(500).json({ success: false, error: result.error });
        }
    } catch (error) {
        console.error('Fehler bei der Bestellverarbeitung:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;