const { command } = require('escpos');
const config = require('../config/receiptConfig');


function generateReceiptTemplate(data) {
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
  
  // Template mit allen Sektionen definieren
  return {
    header: {
      title: auswahl === 'Lieferung' 
        ? `${auswahl} zu ${abhol} Uhr`
        : `${auswahl} Nr.${nr}`,
      timings: eingang === abhol
        ? ['sofort']
        : [`von: ${eingang} Uhr`, `zu: ${abhol} Uhr`]
    },
    
    items: formattedSpeisen.map(speise => ({
      name: speise.name,
      details: `${speise.menge}x Nr.${speise.nr} ${speise.size === "klein" ? "(klein)" : ""}`,
      options: [
        speise.optionListe ? speise.optionListe : null,
        speise.zutatenListe ? speise.zutatenListe : null,
        speise.saucenListe ? speise.saucenListe : null,
        speise.notiz ? `HINWEIS: ${speise.notiz}` : null
      ].filter(Boolean),
      price: speise.preisText
    })),
    
    pricing: {
      discount: discountRate && discountRate >= 1 
        ? { rate: discountRate, basePrice: gesamtpreis }
        : null,
      delivery: liefergebuehr ? liefergebuehr : null,
      total: summe
    },
    
    deliveryInfo: lieferDetails ? {
      name: lieferDetails.name,
      phone: lieferDetails.telefon,
      address: lieferDetails.adresse,
      notes: lieferDetails.hinweis
    } : null
  };
}

/**
 * Druckt eine Bestellquittung basierend auf einem Template
 * @param {Object} printer - Drucker-Instanz
 * @param {Object} template - Quittungs-Template
 */
function printFromTemplate(printer, template) {
  // 1. Header-Sektion
  printer
    .style('normal')
    .font("A")
    .feed(5)
    .align("CT")
    .size(1, 1)
    .text(template.header.title)
    .feed(2)
    .size(0.5, 0.5)
    .text("********************************")
    .size(0.7, 0.7);
  
  template.header.timings.forEach(line => {
    printer.text(line);
  });
  
  printer
    .size(0.5, 0.5)
    .text("********************************")
    .feed(1)
    .align("LT");
  
  // 2. Speisen-Sektion
  template.items.forEach(item => {
    printer
      .size(0.5, 0.5)
      .text(item.name)
      .size(0.7, 0.7)
      .text(item.details)
      .size(0.5, 0.5);
    
    item.options.forEach(option => {
      printer.text(option);
    });
    
    printer
      .text(item.price)
      .feed(2);
  });
  
  // 3. Preis-Sektion
  printer
    .feed(1)
    .align("CT");
  
  if (template.pricing.discount) {
    printer
      .size(0.5, 0.5)
      .text(`Vorläufiger Preis: ${template.pricing.discount.basePrice.toFixed(2)} EUR`)
      .text(`Rabatt: ${template.pricing.discount.rate}%`);
  }
  
  if (template.pricing.delivery) {
    printer
      .size(0.5, 0.5)
      .text(`Liefergebühr: ${template.pricing.delivery.toFixed(2)} EUR`);
  }
  
  printer
    .size(0.7, 0.7)
    .text(`Total: ${template.pricing.total.toFixed(2)} EUR`)
    .feed(2);
  
  // 4. Lieferdetails-Sektion (optional)
  if (template.deliveryInfo) {
    printer.feed(1).align("LT");
    
    if (template.deliveryInfo.name) {
      printer
        .size(0.5, 0.5).text("Name:")
        .size(0.7, 0.7).text(template.deliveryInfo.name);
    }
    
    if (template.deliveryInfo.phone) {
      printer
        .size(0.5, 0.5).text("Telefon:")
        .size(0.7, 0.7).text(template.deliveryInfo.phone);
    }
    
    if (template.deliveryInfo.address) {
      printer
        .size(0.5, 0.5).text("Adresse:")
        .size(0.7, 0.7).text(template.deliveryInfo.address);
    }
    
    if (template.deliveryInfo.notes) {
      printer
        .size(0.5, 0.5).text("Hinweis:")
        .size(0.7, 0.7).text(template.deliveryInfo.notes);
    }
    
    printer.feed(4);
  }
  
  // Abschluss
  printer
    .feed(2)
    .cut();
}

/**
 * Hauptfunktion zum Drucken einer Bestellquittung
 * @param {Object} printer - Drucker-Instanz
 * @param {Object} data - Bestelldaten
 */
function printReceipt(printer, data) {
  const template = generateReceiptTemplate(data);
  printFromTemplate(printer, template);
}

module.exports = {
  printReceipt,
  generateReceiptTemplate, // für Tests und wiederverwendung
  printFromTemplate // für angepasste Templates
};