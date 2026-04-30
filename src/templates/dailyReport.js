/**
 * Druckvorlage für Tagesumsatzberichte
 */

/**
 * Druckt einen Tagesumsatzbericht
 * @param {Object} printer - Drucker-Instanz
 * @param {Object} data - Daten für den Bericht
 */
function printDailyReport(printer, data) {
    const {
        totalUmsatz,
        orderCounts,
        totalOrders,
        percentages,
        firstOrderTime,
        lastOrderTime,
        currentTime,
        formattedDate
    } = data;

    // Berichtskopf
    printer
        .align('CT')
        .size(0.5, 0.5).text("********************************")
        .size(1, 1).text("Tagesumsatz")
        .size(0.7, 0.7).text(formattedDate)
        .size(0.5, 0.5).text(`Stand: ${currentTime} Uhr`)
        .text("********************************")
        .feed(1)
        .align('LT')
        .feed(1);

    // Umsatzübersicht
    printer
        .text(`Umsatz: ${totalUmsatz.toFixed(2)} EUR`)
        .feed(1)
        .text('Gesamt: ' + totalOrders + ' Bestellungen')
        .text('===============================')
        .text(`Vor Ort: ${orderCounts.vorOrt}`)
        .text(`Abholung: ${orderCounts.abholung}`)
        .text(`Lieferung: ${orderCounts.lieferung}`);

    // Umsatzverteilung
    printer
        .feed(1)
        .text('Umsatzverteilung')
        .text('===============================')
        .text(`Vor Ort: ${percentages.vorOrt}%`)
        .text(`Abholung: ${percentages.abholung}%`)
        .text(`Lieferung: ${percentages.lieferung}%`);

    // Vollständigkeitscheck
    printer
        .feed(1)
        .text('Vollständigkeitscheck')
        .text('===============================')
        .text(`Erste Bestellung: \n ${firstOrderTime} Uhr`)
        .text(`Letzte Bestellung: \n ${lastOrderTime} Uhr`)
        .feed(2)
        .cut();
}

module.exports = {
    printDailyReport
};