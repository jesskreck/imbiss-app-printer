/**
 * Hilfsfunktionen zur Formatierung von Daten für den Druck
 */

/**
 * Formatiert eine Zeit im Format "HH:MM"
 * @param {Date} date - Das zu formatierende Datum
 * @returns {string} Formatierte Zeit
 */
function formatTime(date) {
    const hours = date.getHours();
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
}

/**
 * Formatiert das aktuelle Datum im Format "DD.MM.YYYY"
 * @returns {string} Formatiertes Datum
 */
function formatDate() {
    const today = new Date();
    const day = String(today.getDate()).padStart(2, '0');
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const year = today.getFullYear();

    return `${day}.${month}.${year}`;
}

/**
 * Formatiert ein Datum mit Uhrzeit im Format "DD.MM.YYYY HH:MM"
 * @param {Date} date - Das zu formatierende Datum
 * @returns {string} Formatiertes Datum mit Uhrzeit
 */
function formatDateTime(date) {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    return `${day}.${month}.${year} ${hours}:${minutes}`;
}

/**
 * Formatiert Lieferdetails aus einer Bestellung
 * @param {Object} bestellung - Bestellungsobjekt
 * @returns {Object} Formatierte Lieferdetails
 */
function formatLieferung(bestellung) {
    const { liefergebuehr, name, telefon, strasse, hausnummer, liefernotiz } = bestellung;

    let lieferDetails = {
        liefergebuehr: liefergebuehr,
        name: name || '',
        telefon: telefon || '',
        adresse: '',
        hinweis: liefernotiz || ''
    };

    // Überprüfen, ob es ein Komma in der Straße gibt und die Hausnummer vorhanden ist
    if (strasse && hausnummer) {
        const [strassenName, plz] = strasse.split(','); // Straße und Postleitzahl trennen
        lieferDetails.adresse = `${strassenName.trim()} ${hausnummer.trim()}, ${plz.trim()}`;
    } else if (strasse) {
        lieferDetails.adresse = strasse;
    }

    return lieferDetails;
}

/**
 * Generiert formatierte Speisenlisten für den Druck
 * @param {Array} speisen - Array mit Speisen
 * @returns {Array} Formatierte Speisenliste
 */
function generateSpeisenliste(speisen) {
    return speisen.map((item) => {
        const { menge, speise, gesamtpreis, size, notiz } = item;
        const { nr, name, zutaten, option, sauce } = speise;

        // Bei Pommes (#5) Größenauswahl in den Namen integrieren statt separat als Option
        let displayName = name;
        let pommesSizeOption = null;
        if (nr === 5 && Array.isArray(option)) {
            const selected = option.find(o => o.menge > 0);
            if (selected) {
                pommesSizeOption = selected.name;
                const sizeLabel = selected.name.replace(/^Pommes\s+/i, '').trim();
                displayName = `${name} (${sizeLabel})`;
            }
        }

        const einzelpreis = gesamtpreis / menge;
        const preisText = menge >= 2
            ? `${menge} x ${einzelpreis.toFixed(2)} EUR = ${gesamtpreis.toFixed(2)} EUR`
            : `${gesamtpreis.toFixed(2)} EUR`;

        // Filtere Zutatenliste für nur Kraut und Zwiebeln
        const zutatenListe = Array.isArray(zutaten)
            ? zutaten
                .filter(zutat =>
                    ((nr === 7.1 || nr === 7.2) && zutat.menge > 0)
                    || (zutat.name === "Kraut" || zutat.name === "Zwiebeln") && zutat.menge > 0)
                .map(zutat => `${zutat.menge > 1 ? `${zutat.menge}x ` : ''}${zutat.name}`)
                .join(', ')
            : '';

        const optionListe = Array.isArray(option)
            ? option
                .filter(o => o.menge > 0 && o.name !== pommesSizeOption)
                .map(o => `${o.menge > 1 ? `${o.menge}x ` : ''}${o.name}`)
                .join(', ')
            : '';

        const saucenListe = Array.isArray(sauce)
            ? sauce
                .filter(s => s.menge > 0)
                .map(s => `${s.menge > 1 ? `${s.menge}x ` : ''}${s.name}`)
                .join(', ')
            : '';

        return {
            menge,
            nr,
            name: displayName,
            size,
            gesamtpreis,
            einzelpreis,
            preisText,
            zutatenListe,
            optionListe,
            saucenListe,
            notiz
        };
    });
}

module.exports = {
    formatTime,
    formatDate,
    formatDateTime,
    formatLieferung,
    generateSpeisenliste
};