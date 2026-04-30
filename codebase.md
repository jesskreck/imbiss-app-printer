# .gitignore

```
orderCounter.json

```

# package.json

```json
{
  "dependencies": {
    "cors": "^2.8.5",
    "escpos": "^3.0.0-alpha.6",
    "escpos-usb": "^3.0.0-alpha.4",
    "express": "^4.21.0"
  }
}

```

# printer-server.js

```js
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const escpos = require('escpos');
const { command } = escpos;


const { readOrderCounter, initializeOrderCounter, incrementOrderNumber } = require('./orderCounter');
const { saveOrderToJSON } = require('./orderFileStorage');

escpos.USB = require('escpos-usb');

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

//Nr-Counter initialisieren bevor Server Anfragen bearbeitet
initializeOrderCounter();

// Endpunkt für aktuelle Bestellnummer
app.get('/order-number', (req, res) => {
    const data = readOrderCounter();
    res.json({ orderNumber: data.orderNumber });
});

//////////////////////////////////////////////////////////////////// HILFSFUNKTIONEN ////////////////////////////////////////////////////////////////////

function formatTime(date) {
    const hours = date.getHours();
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
}

function formatDate() {
    const today = new Date();
    const day = String(today.getDate()).padStart(2, '0');
    const month = String(today.getMonth() + 1).padStart(2, '0'); // Monate von 0 bis 11, daher +1
    const year = today.getFullYear();

    return `${day}.${month}.${year}`;
}


function formatDateTime(date) {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    return `${day}.${month}.${year} ${hours}:${minutes}`;
}



function generateLists(speisen) {
    return speisen.map((item) => {
        const { menge, speise, gesamtpreis, size, notiz } = item;
        const { nr, name, zutaten, option, sauce, preis } = speise;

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
                .filter(o => o.menge > 0)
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
            name,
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

    console.log("Lieferdetails", lieferDetails);

    return lieferDetails;
}

function calculateGesamtpreis(gesamtpreis, discountRate, liefergebuehr) {
    const validDiscountRate = discountRate ?? 0;

    const summe = gesamtpreis - (gesamtpreis * (validDiscountRate / 100)) + liefergebuehr;
    console.log("summen:", gesamtpreis, validDiscountRate, liefergebuehr);

    return summe;
}

//////////////////////////////////////////////////////////////////// AUSDRUCK BESTELLUNGEN ////////////////////////////////////////////////////////////////////


app.post('/print', (req, res) => {
    try {
        // Daten abfangen
        console.log('Eingehender reg.body:', req.body);
        const { auswahl, bestellung } = req.body;
        const { nr, speisen, gesamtpreis, discountRate, eingangszeit, abholzeit, liefergebuehr } = bestellung;

        // Daten formatieren
        const formattedSpeisen = generateLists(speisen);
        const eingang = formatTime(new Date(eingangszeit));
        const abhol = formatTime(new Date(abholzeit));
        const summe = calculateGesamtpreis(gesamtpreis, discountRate, liefergebuehr);

        // Daten aufbereiten falls Lieferung
        let lieferDetails = '';
        if (auswahl !== 'vor Ort') {
            lieferDetails = formatLieferung(bestellung);
        }

        // Daten in JSON Umsatzlisten abspeichern
        saveOrderToJSON({ auswahl, bestellung, timestamp: new Date().toISOString() });

        //TESTS
    

        // Drucken
        const device = new escpos.USB();
        const options = { encoding: 'CP437' };
        const printer = new escpos.Printer(device, options);

        device.open((error) => {
            if (error) {
                console.error('Error opening device:', error);
                return res.status(500).json({ success: false, error: error.message });
            }

            printer
                .style('normal')
                .font("A")

                .feed(5)
                .align("CT")
                .size(1, 1)

            if (auswahl === 'Lieferung') {
                printer.text(`${auswahl} zu ${abhol} Uhr`);
            } else {
                printer.text(`${auswahl} Nr.${nr}`);
            }                
            
            printer
                .feed(2)
                .size(0.5, 0.5)
                .text("********************************")
                .size(0.7, 0.7)
            if (eingang === abhol) {
                printer.text('sofort');
            } else {
                printer.text(`von: ${eingang} Uhr`)
                    .text(`zu: ${abhol} Uhr`);
            }

            printer
                .size(0.5, 0.5)
                .text("********************************")
                .feed(1)

                .align("LT")

            formattedSpeisen.forEach((speise) => {
                console.log(formattedSpeisen)

                printer
                    .size(0.5, 0.5)
                    .text(speise.name)
                    .size(0.7, 0.7)
                    .text(`${speise.menge}x Nr.${speise.nr} ${speise.size === "klein" ? `(${command.TEXT_FORMAT.TXT_UNDERL2_ON}${speise.size}${command.TEXT_FORMAT.TXT_UNDERL_OFF})` : ""}`)
                    .size(0.5, 0.5)
                if (speise.optionListe) {
                    printer.text(speise.optionListe);
                }
                if (speise.zutatenListe) {
                    printer.text(speise.zutatenListe);
                }
                if (speise.saucenListe) {
                    printer.text(speise.saucenListe);
                }
                printer
                    .text(speise.notiz ? `${command.TEXT_FORMAT.TXT_BOLD_ON}HINWEIS: ${speise.notiz}${command.TEXT_FORMAT.TXT_BOLD_OFF}` : "")
                    .text(speise.preisText)
                    .feed(2);

            });


            printer
                .feed(1)
                .align("CT")

            if (discountRate >= 1) {
                printer
                    .size(0.5, 0.5)
                    .text(`Vorläufiger Preis: ${gesamtpreis.toFixed(2)} EUR`)
                    .text(`Rabatt: ${discountRate}%`)

            }
            if (liefergebuehr) {
                printer
                    .size(0.5, 0.5)
                    .text(`Liefergebühr: ${liefergebuehr.toFixed(2)} EUR`)
            }
            printer
                .size(0.7, 0.7)
                .text(`Total: ${summe.toFixed(2)} EUR`)
                .feed(2)

            if (lieferDetails) {
                printer.
                    feed(1).align("LT")

                if (lieferDetails.name) {
                    printer
                        .size(0.5, 0.5).text("Name:")
                        .size(0.7, 0.7).text(lieferDetails.name)
                }
                if (lieferDetails.telefon) {
                    printer
                        .size(0.5, 0.5).text("Telefon:")
                        .size(0.7, 0.7).text(lieferDetails.telefon)
                }
                if (lieferDetails.adresse) {
                    printer
                        .size(0.5, 0.5).text("Adresse:")
                        .size(0.7, 0.7).text(lieferDetails.adresse)
                }
                if (lieferDetails.hinweis) {
                    printer
                        .size(0.5, 0.5).text("Hinweis:")
                        .size(0.7, 0.7).text(lieferDetails.hinweis)
                }
                printer
                    .feed(4)
            }

            printer
                .feed(2)
                .cut()
                .close();

            incrementOrderNumber();

            res.json({ success: true });
        });
    } catch (error) {
        console.error('Error in printReceipt:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

//////////////////////////////////////////////////////////////////// TAGESUMSATZ ////////////////////////////////////////////////////////////////////
app.get('/print-tagesumsatz', (req, res) => {
    try {
        const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
        const filePath = path.join(__dirname, `../umsatzlisten/umsatz-${date}.json`);
        fs.readFile(filePath, 'utf8', (err, data) => {
            if (err) {
                return res.status(500).json({ success: false, message: 'Fehler beim Laden der Umsatzdaten' });
            }
            const jsonData = JSON.parse(data);
            const totalUmsatz = jsonData.reduce((acc, order) => acc + order.bestellung.gesamtpreis, 0);
            const orderCounts = jsonData.reduce(
                (counts, order) => {
                    if (order.auswahl === 'vor Ort') counts.vorOrt += 1;
                    else if (order.auswahl === 'Abholung') counts.abholung += 1;
                    else if (order.auswahl === 'Lieferung') counts.lieferung += 1;
                    return counts;
                },
                { vorOrt: 0, abholung: 0, lieferung: 0 }
            );
            const totalOrders = orderCounts.vorOrt + orderCounts.abholung + orderCounts.lieferung;
            // Umsatzverteilung berechnen
            const percentVorOrt = ((orderCounts.vorOrt / totalOrders) * 100).toFixed(0);
            const percentAbholung = ((orderCounts.abholung / totalOrders) * 100).toFixed(0);
            const percentLieferung = ((orderCounts.lieferung / totalOrders) * 100).toFixed(0);
            // Erste und letzte Bestellung für den Quality Check
            const firstOrderTime = formatDateTime(new Date(new Date(jsonData[0].bestellung.eingangszeit)));
            const lastOrderTime = formatDateTime(new Date(new Date(jsonData[jsonData.length - 1].bestellung.eingangszeit)));
            const currentTime = formatTime(new Date());
            const formattedDate = formatDate(date);
            // Drucken
            const device = new escpos.USB();
            const options = { encoding: 'CP437' };
            const printer = new escpos.Printer(device, options);
            device.open((error) => {
                if (error) {
                    return res.status(500).json({ success: false, error: error.message });
                }
                printer
                    .align('CT')
                    .size(0.5, 0.5).text("********************************")
                    .size(1, 1).text("Tagesumsatz")
                    .size(0.7, 0.7).text(formattedDate)
                    .size(0.5, 0.5).text(`Stand: ${currentTime} Uhr`)
                    .text("********************************")
                    .feed(1)
                    .align('LT')
                    .feed(1)
                    .text(`Umsatz: ${totalUmsatz.toFixed(2)} EUR`)
                    .feed(1)
                    .text('Gesamt: ' + totalOrders + ' Bestellungen')
                    .text('===============================')
                    .text(`Vor Ort: ${orderCounts.vorOrt}`)
                    .text(`Abholung: ${orderCounts.abholung}`)
                    .text(`Lieferung: ${orderCounts.lieferung}`)
                    .feed(1)
                    .text('Umsatzverteilung')
                    .text('===============================')
                    .text(`Vor Ort: ${percentVorOrt}%`)
                    .text(`Abholung: ${percentAbholung}%`)
                    .text(`Lieferung: ${percentLieferung}%`)
                    .feed(1)
                    .text('Vollständigkeitscheck')
                    .text('===============================')
                    .text(`Erste Bestellung: \n ${firstOrderTime} Uhr`)
                    .text(`Letzte Bestellung: \n ${lastOrderTime} Uhr`)
                    .feed(2)
                    .cut()
                    .close(() => {
                        // Datei löschen, nachdem der Druck abgeschlossen ist
                        fs.unlink(filePath, (deleteErr) => {
                            if (deleteErr) {
                                console.error('Fehler beim Löschen:', deleteErr);
                                return res.status(500).json({ success: false, message: 'Fehler beim Löschen' });
                            }
                            res.json({ success: true });
                        });
                    });
            });
        });
    } catch (error) {
        console.error('Error in printReceipt:', error);
        res.status(500).json({ success: false, message: 'Fehler beim Drucken des Tagesumsatzes' });
    }
});
//////////////////////////////////////////////////////////////////// TAGESBERICHT ////////////////////////////////////////////////////////////////////
app.get('/print-tagesbericht', (req, res) => {
    try {
        const filePath = path.join(__dirname, `../umsatzlisten/umsatz-${new Date().toISOString().split('T')[0]}.json`);
        fs.readFile(filePath, 'utf8', (err, data) => {
            if (err) {
                return res.status(500).json({ success: false, message: 'Fehler beim Lesen der Umsatzdatei.' });
            }
            const bestellungen = JSON.parse(data);
            const speisenMap = {};
            // Iteriere über alle Bestellungen und Speisen, um die Anzahl zu zählen
            bestellungen.forEach((bestellung) => {
                bestellung.bestellung.speisen.forEach((speiseBestellt) => {
                    const speiseNr = speiseBestellt.speise.nr;
                    if (!speisenMap[speiseNr]) {
                        speisenMap[speiseNr] = 0;
                    }
                    speisenMap[speiseNr] += speiseBestellt.menge;
                });
            });
            // Sortiere die Speisen nach der Anzahl
            const sortierteSpeisen = Object.entries(speisenMap).sort((a, b) => b[1] - a[1]);
            const reportLines = sortierteSpeisen.map(([speiseNr, menge]) => `Nr.${speiseNr}: ${menge}x`).join('\n');
            const now = new Date();
            const firstOrderTime = formatDateTime(new Date(new Date(bestellungen[0].bestellung.eingangszeit)));
            const lastOrderTime = formatDateTime(new Date(new Date(bestellungen[bestellungen.length - 1].bestellung.eingangszeit)));
            const reportTime = `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
            const reportDate = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}.${now.getFullYear()}`;
            // Sende den Bericht an den Drucker
            const device = new escpos.USB();
            const options = { encoding: 'CP437' };
            const printer = new escpos.Printer(device, options);
            device.open((error) => {
                if (error) {
                    console.error('Error opening device:', error);
                    return res.status(500).json({ success: false, error: error.message });
                }
                printer
                    .align('CT')
                    .size(0.5, 0.5).text("********************************")
                    .size(1, 1).text("Tagesbericht")
                    .size(0.7, 0.7).text(reportDate)
                    .size(0.5, 0.5).text(`Stand: ${reportTime} Uhr`)
                    .text("********************************")
                    .feed(1)
                    .align('LT')
                    .text("Speise Charts")
                    .text('===============================')
                    .text(reportLines)
                    .feed(2)
                    .text('Vollständigkeitscheck')
                    .text('===============================')
                    .text(`Erste Bestellung: \n ${firstOrderTime} Uhr`)
                    .text(`Letzte Bestellung: \n ${lastOrderTime} Uhr`)
                    .feed(2)
                    .cut()
                    .close();
                res.json({ success: true });
            });
        });
    } catch (error) {
        console.error('Error in printTagesbericht:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});



/////////////////////////////////// App Listen Port /////////////////////////////////// 

app.listen(port, () => {
    console.log(`Printer server is running on port ${port}`);
    console.log(`Wenn dieses Fenster geschlossen wird, funktioniert der Drucker nicht.`);

});

```

# server.js

```js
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
```

# src\config\printer.js

```js

```

# src\models\order.js

```js

```

# src\models\reports.js

```js

```

# src\routes\orderRoutes.js

```js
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
```

# src\routes\reportRoutes.js

```js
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
```

# src\services\orderCounter.js

```js
const fs = require('fs');
const path = require('path');

const orderCounterFile = path.join(__dirname, 'orderCounter.json');
const initialData = {
    date: new Date().toISOString().split('T')[0], // Aktuelles Datum
    orderNumber: 1,
};

// Hilfsfunktion zum Lesen der aktuellen Bestellnummer
function readOrderCounter() {
  try {
    const data = fs.readFileSync(orderCounterFile, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    fs.writeFileSync(orderCounterFile, JSON.stringify(initialData, null, 2));
    return initialData;
  }
}

// Hilfsfunktion zum Initialisieren des Order Counters beim Start
function initializeOrderCounter() {
  const currentDate = new Date().toISOString().split('T')[0];
  let data = readOrderCounter();

  // Überprüfen, ob das gespeicherte Datum nicht aktuell ist
  if (data.date !== currentDate) {
    data = { date: currentDate, orderNumber: 1 };
    fs.writeFileSync(orderCounterFile, JSON.stringify(data, null, 2));
  }
}

// Hilfsfunktion zum Hochzählen der Bestellnummer
function incrementOrderNumber() {
  const currentDate = new Date().toISOString().split('T')[0];
  let data = readOrderCounter();

  if (data.date !== currentDate) {
    data = { date: currentDate, orderNumber: 1 };
  } else {
    data.orderNumber += 1;
  }

  fs.writeFileSync(orderCounterFile, JSON.stringify(data, null, 2));
}

module.exports = { readOrderCounter, initializeOrderCounter, incrementOrderNumber };

```

# src\services\orderCounter.json

```json
{
  "date": "2025-04-06",
  "orderNumber": 2
}
```

# src\services\orderStorage.js

```js
const fs = require('fs');
const path = require('path');

function saveOrderToJSON(order) {
    const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    const filePath = path.join(__dirname, `../umsatzlisten/umsatz-${date}.json`);

    fs.readFile(filePath, 'utf8', (err, data) => {
        let jsonData = [];

        if (!err && data) {
            jsonData = JSON.parse(data); // Existierende Daten parsen
        }

        jsonData.push(order); // Neue Bestellung hinzufügen

        fs.writeFile(filePath, JSON.stringify(jsonData, null, 2), (err) => {
            if (err) {
                console.error('Fehler beim Schreiben der Datei:', err);
            } else {
                console.log('Bestellung erfolgreich in der Umsatzdatei gespeichert.');
            }
        });
    });
}

module.exports = { saveOrderToJSON };

```

# src\services\printerService.js

```js
/**
 * Service zur Steuerung des Druckers
 */
const escpos = require('escpos');
escpos.USB = require('escpos-usb');

// Vorlagen importieren
const receiptTemplate = require('../templates/receipt');
const dailyReportTemplate = require('../templates/dailyReport');
const salesReportTemplate = require('../templates/salesReport');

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
 * Druckt eine Bestellquittung
 * @param {Object} data - Vorbereitete Bestelldaten
 * @returns {Promise<void>} 
 */
async function printOrderReceipt(data) {
    try {
        const { printer, device } = await createPrinter();
        
        // Verwende die Bestellvorlage
        receiptTemplate.printReceipt(printer, data);
        
        // Schließe den Drucker
        printer.close();
        
        return { success: true };
    } catch (error) {
        console.error('Fehler beim Drucken der Quittung:', error);
        return { success: false, error: error.message };
    }
}

/**
 * Druckt einen Tagesumsatzbericht
 * @param {Object} data - Daten für den Bericht
 * @returns {Promise<void>}
 */
async function printDailyReport(data) {
    try {
        const { printer, device } = await createPrinter();
        
        // Verwende die Tagesberichtsvorlage
        dailyReportTemplate.printDailyReport(printer, data);
        
        // Schließe den Drucker
        printer.close();
        
        return { success: true };
    } catch (error) {
        console.error('Fehler beim Drucken des Tagesberichts:', error);
        return { success: false, error: error.message };
    }
}

/**
 * Druckt eine Verkaufsstatistik
 * @param {Object} data - Daten für die Statistik
 * @returns {Promise<void>}
 */
async function printSalesReport(data) {
    try {
        const { printer, device } = await createPrinter();
        
        // Verwende die Verkaufsberichtsvorlage
        salesReportTemplate.printSalesReport(printer, data);
        
        // Schließe den Drucker
        printer.close();
        
        return { success: true };
    } catch (error) {
        console.error('Fehler beim Drucken der Verkaufsstatistik:', error);
        return { success: false, error: error.message };
    }
}

module.exports = {
    printOrderReceipt,
    printDailyReport,
    printSalesReport
};
```

# src\services\reportService.js

```js

```

# src\templates\dailyReport.js

```js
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
```

# src\templates\receipt.js

```js
/**
 * Druckvorlage für Bestellquittungen
 */
const { command } = require('escpos');

/**
 * Druckt den Bestellkopf (Auswahl und Nummer/Zeit)
 * @param {Object} printer - Drucker-Instanz
 * @param {string} auswahl - Bestellart (vor Ort, Abholung, Lieferung)
 * @param {number} nr - Bestellnummer
 * @param {string} eingang - Formatierte Eingangszeit
 * @param {string} abhol - Formatierte Abholzeit
 */
function printOrderHeader(printer, auswahl, nr, eingang, abhol) {
    printer
        .style('normal')
        .font("A")
        .feed(5)
        .align("CT")
        .size(1, 1);

    if (auswahl === 'Lieferung') {
        printer.text(`${auswahl} zu ${abhol} Uhr`);
    } else {
        printer.text(`${auswahl} Nr.${nr}`);
    }                
    
    printer
        .feed(2)
        .size(0.5, 0.5)
        .text("********************************")
        .size(0.7, 0.7);
        
    if (eingang === abhol) {
        printer.text('sofort');
    } else {
        printer
            .text(`von: ${eingang} Uhr`)
            .text(`zu: ${abhol} Uhr`);
    }

    printer
        .size(0.5, 0.5)
        .text("********************************")
        .feed(1)
        .align("LT");
}

/**
 * Druckt eine einzelne Speise
 * @param {Object} printer - Drucker-Instanz
 * @param {Object} speise - Formatierte Speise
 */
function printOrderItem(printer, speise) {
    printer
        .size(0.5, 0.5)
        .text(speise.name)
        .size(0.7, 0.7)
        .text(`${speise.menge}x Nr.${speise.nr} ${speise.size === "klein" ? `(${command.TEXT_FORMAT.TXT_UNDERL2_ON}${speise.size}${command.TEXT_FORMAT.TXT_UNDERL_OFF})` : ""}`);
    
    printer.size(0.5, 0.5);
    
    if (speise.optionListe) {
        printer.text(speise.optionListe);
    }
    if (speise.zutatenListe) {
        printer.text(speise.zutatenListe);
    }
    if (speise.saucenListe) {
        printer.text(speise.saucenListe);
    }
    
    printer
        .text(speise.notiz ? `${command.TEXT_FORMAT.TXT_BOLD_ON}HINWEIS: ${speise.notiz}${command.TEXT_FORMAT.TXT_BOLD_OFF}` : "")
        .text(speise.preisText)
        .feed(2);
}

/**
 * Druckt Preisinformationen
 * @param {Object} printer - Drucker-Instanz
 * @param {number} gesamtpreis - Grundpreis
 * @param {number} discountRate - Rabattsatz
 * @param {number} liefergebuehr - Liefergebühr
 * @param {number} summe - Gesamtsumme
 */
function printPriceInfo(printer, gesamtpreis, discountRate, liefergebuehr, summe) {
    printer
        .feed(1)
        .align("CT");

    if (discountRate && discountRate >= 1) {
        printer
            .size(0.5, 0.5)
            .text(`Vorläufiger Preis: ${gesamtpreis.toFixed(2)} EUR`)
            .text(`Rabatt: ${discountRate}%`);
    }
    
    if (liefergebuehr) {
        printer
            .size(0.5, 0.5)
            .text(`Liefergebühr: ${liefergebuehr.toFixed(2)} EUR`);
    }
    
    printer
        .size(0.7, 0.7)
        .text(`Total: ${summe.toFixed(2)} EUR`)
        .feed(2);
}

/**
 * Druckt Lieferdetails
 * @param {Object} printer - Drucker-Instanz
 * @param {Object} lieferDetails - Formatierte Lieferdetails
 */
function printDeliveryInfo(printer, lieferDetails) {
    if (!lieferDetails) return;
    
    printer
        .feed(1)
        .align("LT");

    if (lieferDetails.name) {
        printer
            .size(0.5, 0.5).text("Name:")
            .size(0.7, 0.7).text(lieferDetails.name);
    }
    
    if (lieferDetails.telefon) {
        printer
            .size(0.5, 0.5).text("Telefon:")
            .size(0.7, 0.7).text(lieferDetails.telefon);
    }
    
    if (lieferDetails.adresse) {
        printer
            .size(0.5, 0.5).text("Adresse:")
            .size(0.7, 0.7).text(lieferDetails.adresse);
    }
    
    if (lieferDetails.hinweis) {
        printer
            .size(0.5, 0.5).text("Hinweis:")
            .size(0.7, 0.7).text(lieferDetails.hinweis);
    }
    
    printer.feed(4);
}

/**
 * Druckt eine vollständige Bestellquittung
 * @param {Object} printer - Drucker-Instanz
 * @param {Object} data - Bestelldaten
 */
function printReceipt(printer, data) {
    const { 
        auswahl, 
        bestellung, 
        formattedSpeisen,
        eingang,
        abhol,
        summe,
        lieferDetails
    } = data;
    
    const { nr, gesamtpreis, discountRate, liefergebuehr } = bestellung;
    
    // Drucke Bestellkopf
    printOrderHeader(printer, auswahl, nr, eingang, abhol);
    
    // Drucke alle Speisen
    formattedSpeisen.forEach(speise => {
        printOrderItem(printer, speise);
    });
    
    // Drucke Preisinformationen
    printPriceInfo(printer, gesamtpreis, discountRate, liefergebuehr, summe);
    
    // Drucke Lieferdetails falls vorhanden
    if (lieferDetails) {
        printDeliveryInfo(printer, lieferDetails);
    }
    
    // Abschluss
    printer
        .feed(2)
        .cut();
}

module.exports = {
    printReceipt,
    printOrderHeader,
    printOrderItem,
    printPriceInfo,
    printDeliveryInfo
};
```

# src\templates\salesReport.js

```js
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
```

# src\utils\calculators.js

```js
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
```

# src\utils\formatters.js

```js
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
                .filter(o => o.menge > 0)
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
            name,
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
```

