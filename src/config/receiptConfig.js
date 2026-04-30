module.exports = {
    // Aktivierte Abschnitte und deren Reihenfolge
    sections: [
      { id: 'header', enabled: true },
      { id: 'items', enabled: true },
      { id: 'pricing', enabled: true },
      { id: 'deliveryInfo', enabled: true, onlyForType: 'Lieferung' },
      { id: 'footer', enabled: false, content: 'Vielen Dank für Ihren Einkauf!' }
    ],
    
    // Formatierungseinstellungen für die verschiedenen Abschnitte
    formatting: {
      header: {
        titleSize: [1, 1],
        titleAlign: 'CT',
        timingSize: [0.7, 0.7],
        dividerText: '********************************'
      },
      
      items: {
        nameSize: [0.5, 0.5],
        detailsSize: [0.7, 0.7],
        optionsSize: [0.5, 0.5],
        highlightNote: true      // Hinweise fett drucken
      },
      
      pricing: {
        align: 'CT',
        discountSize: [0.5, 0.5],
        deliverySize: [0.5, 0.5],
        totalSize: [0.7, 0.7]
      },
      
      deliveryInfo: {
        labelSize: [0.5, 0.5],
        valueSize: [0.7, 0.7],
        spacing: 0              // Abstand zwischen Einträgen
      },
      
      footer: {
        size: [0.5, 0.5],
        align: 'CT'
      }
    },
    
    // Textbausteine (können für Mehrsprachigkeit genutzt werden)
    text: {
      de: {
        name: 'Name:',
        phone: 'Telefon:',
        address: 'Adresse:',
        note: 'Hinweis:',
        discount: 'Rabatt:',
        deliveryFee: 'Liefergebühr:',
        total: 'Total:',
        currency: 'EUR',
        immediately: 'sofort',
        from: 'von:',
        to: 'zu:'
      },
      en: {
        name: 'Name:',
        phone: 'Phone:',
        address: 'Address:',
        note: 'Note:',
        discount: 'Discount:',
        deliveryFee: 'Delivery fee:',
        total: 'Total:',
        currency: 'EUR',
        immediately: 'immediately',
        from: 'from:',
        to: 'to:'
      }
    },
    
    // Standard-Sprache 
    defaultLanguage: 'de',
    
    // Spezielle Formatierung für bestimmte Bestelltypen
    orderTypeFormatting: {
      'Lieferung': {
        headerEmphasis: true,
        extraFooterSpace: 4
      },
      'Abholung': {
        headerEmphasis: true
      },
      'vor Ort': {
        headerEmphasis: false
      }
    }
  };