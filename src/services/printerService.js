/**
 * Service zur Steuerung des Druckers
 */
const escpos = require('escpos');
escpos.USB = require('escpos-usb');

// Vorlagen importieren
const receiptTemplate = require('../templates/receipt');
const dailyReportTemplate = require('../templates/dailyReport');
const salesReportTemplate = require('../templates/salesReport');
const config = require('../config/receiptConfig');

/**
 * Erzeugt eine Printer-Instanz
 * @returns {Promise<Object>} Promise mit Printer-Objekt
 */
function createPrinter() {
    return new Promise((resolve, reject) => {
        try {
            const device = new escpos.USB();
            const options = { encoding: 'CP437' };
            const printer = new escpos.Printer(device, options);
            
            device.open((error) => {
                if (error) {
                    reject(error);
                    return;
                }
                resolve({ printer, device });
            });
        } catch (error) {
            reject(error);
        }
    });
}

/**
 * Zentrale Fehlerbehandlung für alle Druckvorgänge
 * @param {Function} printFunction - Funktion, die den Druck ausführt
 * @param {Object} data - Daten für den Druck
 * @returns {Promise<Object>} Ergebnis des Druckvorgangs
 */
async function safePrint(printFunction, data) {
    try {
        const { printer, device } = await createPrinter();
        
        // Führe die eigentliche Druckfunktion aus
        await printFunction(printer, data);
        
        // Schließe den Drucker
        printer.close();
        
        return { success: true };
    } catch (error) {
        console.error(`Druckfehler: ${error.message}`, error);
        return { success: false, error: error.message };
    }
}

/**
 * Druckt eine Bestellquittung
 * @param {Object} data - Vorbereitete Bestelldaten
 * @returns {Promise<Object>} Ergebnis des Druckvorgangs
 */
async function printOrderReceipt(data) {
    return await safePrint((printer, data) => {
        // Erzeuge Template und drucke es
        const template = receiptTemplate.generateReceiptTemplate(data);
        receiptTemplate.printFromTemplate(printer, template, config);
    }, data);
}

/**
 * Druckt einen Tagesumsatzbericht
 * @param {Object} data - Daten für den Bericht
 * @returns {Promise<Object>} Ergebnis des Druckvorgangs
 */
async function printDailyReport(data) {
    return await safePrint((printer, data) => {
        // Verwende bestehende Tagesberichtsvorlage
        dailyReportTemplate.printDailyReport(printer, data);
    }, data);
}

/**
 * Druckt eine Verkaufsstatistik
 * @param {Object} data - Daten für die Statistik
 * @returns {Promise<Object>} Ergebnis des Druckvorgangs
 */
async function printSalesReport(data) {
    return await safePrint((printer, data) => {
        // Verwende bestehende Verkaufsberichtsvorlage
        salesReportTemplate.printSalesReport(printer, data);
    }, data);
}

module.exports = {
    printOrderReceipt,
    printDailyReport,
    printSalesReport
};