/**
 * API-Routen für Berichte
 */
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

// Service-Imports
const printerService = require('../services/printerService');

// Utility-Imports
const { formatTime, formatDate, formatDateTime } = require('../utils/formatters');
const { calculateOrderStatistics, calculateSalesStatistics } = require('../utils/calculators');

/**
 * GET /reports/daily
 * Druckt einen Tagesumsatzbericht
 */
router.get('/daily', (req, res) => {
    try {
        const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
        const filePath = path.join(__dirname, `../../umsatzlisten/umsatz-${date}.json`);

        fs.readFile(filePath, 'utf8', async (err, data) => {
            if (err) {
                return res.status(500).json({ 
                    success: false, 
                    message: 'Fehler beim Laden der Umsatzdaten' 
                });
            }

            const jsonData = JSON.parse(data);
            const stats = calculateOrderStatistics(jsonData);

            // Formatiere Zeitdaten
            const currentTime = formatTime(new Date());
            const formattedDate = formatDate();
            const firstOrderTime = stats.firstOrder ? 
                formatDateTime(new Date(stats.firstOrder.bestellung.eingangszeit)) : 'N/A';
            const lastOrderTime = stats.lastOrder ? 
                formatDateTime(new Date(stats.lastOrder.bestellung.eingangszeit)) : 'N/A';

            // Bereite Daten für den Druck vor
            const printData = {
                totalUmsatz: stats.totalUmsatz,
                orderCounts: stats.orderCounts,
                totalOrders: stats.totalOrders,
                percentages: stats.percentages,
                firstOrderTime,
                lastOrderTime,
                currentTime,
                formattedDate
            };

            // Drucke den Bericht
            const result = await printerService.printDailyReport(printData);

            if (result.success) {
                // Datei löschen, nachdem der Druck abgeschlossen ist
                fs.unlink(filePath, (deleteErr) => {
                    if (deleteErr) {
                        console.error('Fehler beim Löschen:', deleteErr);
                        return res.status(500).json({ 
                            success: false, 
                            message: 'Fehler beim Löschen der Datei' 
                        });
                    }
                    res.json({ success: true });
                });
            } else {
                res.status(500).json({ 
                    success: false, 
                    message: 'Fehler beim Drucken des Berichts',
                    error: result.error
                });
            }
        });
    } catch (error) {
        console.error('Fehler beim Tagesumsatzbericht:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Fehler beim Drucken des Tagesumsatzes',
            error: error.message
        });
    }
});

/**
 * GET /reports/sales
 * Druckt einen Verkaufsbericht
 */
router.get('/sales', (req, res) => {
    try {
        const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
        const filePath = path.join(__dirname, `../../umsatzlisten/umsatz-${date}.json`);

        fs.readFile(filePath, 'utf8', async (err, data) => {
            if (err) {
                return res.status(500).json({ 
                    success: false, 
                    message: 'Fehler beim Lesen der Umsatzdatei.' 
                });
            }

            const bestellungen = JSON.parse(data);
            const sortedItems = calculateSalesStatistics(bestellungen);
            
            // Zeitdaten formatieren
            const now = new Date();
            const reportTime = formatTime(now);
            const reportDate = formatDate();
            
            const firstOrderTime = bestellungen.length > 0 ? 
                formatDateTime(new Date(bestellungen[0].bestellung.eingangszeit)) : 'N/A';
            const lastOrderTime = bestellungen.length > 0 ? 
                formatDateTime(new Date(bestellungen[bestellungen.length - 1].bestellung.eingangszeit)) : 'N/A';

            // Daten für den Druck vorbereiten
            const printData = {
                sortedItems,
                firstOrderTime,
                lastOrderTime,
                reportTime,
                reportDate
            };

            // Drucken
            const result = await printerService.printSalesReport(printData);

            if (result.success) {
                res.json({ success: true });
            } else {
                res.status(500).json({ 
                    success: false, 
                    error: result.error 
                });
            }
        });
    } catch (error) {
        console.error('Fehler beim Verkaufsbericht:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

module.exports = router;