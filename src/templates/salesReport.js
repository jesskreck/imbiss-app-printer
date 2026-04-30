/**
 * Druckvorlage für Verkaufsberichte
 */

/**
 * Druckt einen Verkaufsbericht (Tagesbericht)
 * @param {Object} printer - Drucker-Instanz
 * @param {Object} data - Daten für den Bericht
 */
function printSalesReport(printer, data) {
    const {
        sortedItems,
        firstOrderTime,
        lastOrderTime,
        reportTime,
        reportDate
    } = data;

    // Berichtskopf
    printer
        .align('CT')
        .size(0.5, 0.5).text("********************************")
        .size(1, 1).text("Tagesbericht")
        .size(0.7, 0.7).text(reportDate)
        .size(0.5, 0.5).text(`Stand: ${reportTime} Uhr`)
        .text("********************************")
        .feed(1)
        .align('LT');

    // Speise-Charts
    printer
        .text("Speise Charts")
        .text('===============================');
    
    // Liste der verkauften Speisen
    sortedItems.forEach(item => {
        printer.text(`Nr.${item.nr}: ${item.count}x`);
    });

    // Vollständigkeitscheck
    printer
        .feed(2)
        .text('Vollständigkeitscheck')
        .text('===============================')
        .text(`Erste Bestellung: \n ${firstOrderTime} Uhr`)
        .text(`Letzte Bestellung: \n ${lastOrderTime} Uhr`)
        .feed(2)
        .cut();
}

module.exports = {
    printSalesReport
};