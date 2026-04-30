/**
 * Hilfsfunktionen für Berechnungen
 */

/**
 * Berechnet den Gesamtpreis unter Berücksichtigung von Rabatt und Liefergebühr
 * @param {number} gesamtpreis - Grundpreis
 * @param {number} discountRate - Rabattsatz in Prozent
 * @param {number} liefergebuehr - Liefergebühr
 * @returns {number} Berechneter Gesamtpreis
 */
function calculateGesamtpreis(gesamtpreis, discountRate, liefergebuehr) {
    const validDiscountRate = discountRate ?? 0;
    const validLiefergebuehr = liefergebuehr ?? 0;

    return gesamtpreis - (gesamtpreis * (validDiscountRate / 100)) + validLiefergebuehr;
}

/**
 * Berechnet Bestellstatistiken aus einem Array von Bestellungen
 * @param {Array} bestellungen - Array von Bestellungen
 * @returns {Object} Berechnete Statistiken
 */
function calculateOrderStatistics(bestellungen) {
    // Gesamtumsatz berechnen
    const totalUmsatz = bestellungen.reduce((acc, order) => 
        acc + order.bestellung.gesamtpreis, 0);
    
    // Bestellungen nach Typ zählen
    const orderCounts = bestellungen.reduce(
        (counts, order) => {
            if (order.auswahl === 'vor Ort') counts.vorOrt += 1;
            else if (order.auswahl === 'Abholung') counts.abholung += 1;
            else if (order.auswahl === 'Lieferung') counts.lieferung += 1;
            return counts;
        },
        { vorOrt: 0, abholung: 0, lieferung: 0 }
    );
    
    // Gesamtanzahl der Bestellungen
    const totalOrders = orderCounts.vorOrt + orderCounts.abholung + orderCounts.lieferung;
    
    // Prozentuale Verteilung
    const percentages = {
        vorOrt: totalOrders ? ((orderCounts.vorOrt / totalOrders) * 100).toFixed(0) : "0",
        abholung: totalOrders ? ((orderCounts.abholung / totalOrders) * 100).toFixed(0) : "0",
        lieferung: totalOrders ? ((orderCounts.lieferung / totalOrders) * 100).toFixed(0) : "0"
    };
    
    // Erste und letzte Bestellung (wenn vorhanden)
    const firstOrder = bestellungen.length > 0 ? bestellungen[0] : null;
    const lastOrder = bestellungen.length > 0 ? bestellungen[bestellungen.length - 1] : null;
    
    return {
        totalUmsatz,
        orderCounts,
        totalOrders,
        percentages,
        firstOrder,
        lastOrder
    };
}

/**
 * Erstellt eine Statistik der verkauften Speisen
 * @param {Array} bestellungen - Array von Bestellungen
 * @returns {Array} Sortierte Liste der Speisen und ihrer Anzahl
 */
function calculateSalesStatistics(bestellungen) {
    const speisenMap = {};
    
    // Anzahl der verkauften Speisen zählen
    bestellungen.forEach((bestellung) => {
        bestellung.bestellung.speisen.forEach((speiseBestellt) => {
            const speiseNr = speiseBestellt.speise.nr;
            if (!speisenMap[speiseNr]) {
                speisenMap[speiseNr] = {
                    nr: speiseNr,
                    name: speiseBestellt.speise.name,
                    count: 0
                };
            }
            speisenMap[speiseNr].count += speiseBestellt.menge;
        });
    });
    
    // Nach Anzahl der Verkäufe sortieren
    return Object.values(speisenMap).sort((a, b) => b.count - a.count);
}

module.exports = {
    calculateGesamtpreis,
    calculateOrderStatistics,
    calculateSalesStatistics
};