/**
 * Color mappings for the different types of quantity changes, price changes and price sources.
 * The keys of the objects are classes that will be toggled to the cells.
 * The values is the HEX color code that corresponds to each class, for both light and dark items.
 * 
 * This is just indicative (variable is just used to create the CSS variables).
 */
const cellColors = {
  light: {
    'qty-COEF': '#81A6C6',
    'qty-PONDERATION': '#AACDDC',
    'qty-MANUAL': '#F3E3D0',

    'price-change-LTA': '#FF8383',
    'price-change-PRICE_ERROR': '#FF3737',
    'price-change-RM': '#CA5995',
    'price-change-TECHNICAL_MODIF': '#FBEFEF',
    'price-change-TOKEN': '#FF9A86',
    'price-change-TOKEN1': '#FFB399',
    'price-change-TOKEN2': '#FFD6A6',
    'price-change-TOKEN3': '#FFF0BE',
    'price-change-AGREEMENT': '#E36A6A',

    'price-source-REAL': '#BFC6C4',
    'price-source-MANUAL': '#E8E2D8',
    'price-source-AGREEMENT': '#6F8F72',
    'price-source-EDI': '#F2A65A'
  },
  dark: {

    'qty-COEF': '#1E3A5F',                          // deep blue
    'qty-PONDERATION': '#1F6F78',                   // teal
    'qty-MANUAL': '#7A4A1C',                        // copper

    'price-change-LTA': '#7A1C1C',                  // deep red
    'price-change-PRICE_ERROR': '#B00020',          // strong error red
    'price-change-RM': '#5A2D82',                   // purple
    'price-change-TECHNICAL_MODIF': '#1F4E79',      // deep blue
    'price-change-TOKEN': '#8C4B00',                // burnt orange
    'price-change-TOKEN1': '#B26B00',               // amber
    'price-change-TOKEN2': '#8A7A00',               // olive
    'price-change-TOKEN3': '#4F7A28',               // green
    'price-change-AGREEMENT': '#00695C',            // teal

    'price-source-REAL': '#2E7D32',                 // green
    'price-source-MANUAL': '#8D6E63',               // warm brown
    'price-source-AGREEMENT': '#1565C0',            // strong blue
    'price-source-EDI': '#B26A00'                   // amber
  }
};


/**
 * ColorMap for each type of quantity change.
 * The key is the possible values that the column it applies to, can have. 
 * The value is the CSS class that will be toggled in the UI to change the color of the cell.
 */
export const qtyChangeColorMapping = {
    'COEF': 'qty-COEF',                                                 
    'PONDERATION': 'qty-PONDERATION', 
    'MANUAL': 'qty-MANUAL'
};


/**
 * ColorMap for each type of price change.
 * The key is the possible values that the column it applies to, can have. 
 * The value is the CSS class that will be toggled in the UI to change the color of the cell.
 */
export const priceChangeColorMapping = {
    'LTA': 'price-change-LTA',
    'PRICE ERROR': 'price-change-PRICE_ERROR',
    'RM': 'price-change-RM', 
    'TECHNICAL MODIF': 'price-change-TECHNICAL_MODIF', 
    'MANUAL': 'price-change-MANUAL',
    'TOKEN': 'price-change-TOKEN',
    'TOKEN1': 'price-change-TOKEN1',
    'TOKEN2': 'price-change-TOKEN2',
    'TOKEN3': 'price-change-TOKEN3',
    'AGREEMENT': 'price-change-AGREEMENT'
};


/**
 * ColorMap for each type of price source.
 * The key is the possible values that the column it applies to, can have. 
 * The value is the CSS class that will be toggled in the UI to change the color of the cell.
 */
export const priceSourceColorMapping = {
    'REAL':'price-source-REAL', 
    'MANUAL': 'price-source-MANUAL', 
    'AGREEMENT':'price-source-AGREEMENT',
    'EDI': 'price-source-EDI'
}; 


/**
 * ColorMap for each type of qty source.
 * The key is the possible place where the data can come from.
 * The value is the CSS class that will be toggled in the UI to change the color of the cell.
 */
export const qtySourceColorMapping = {
  'REAL': 'qty-source-REAL',
  'EDI': 'qty-source-EDI',
  'MANUAL': 'qty-source-MANUAL',
  'IHS': 'qty-source-IHS',
  'STELLANTIS': 'qty-source-STELLANTIS',
  'RSA': 'qty-source-RSA'
};

