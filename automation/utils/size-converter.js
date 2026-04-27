'use strict';

// LATAM numeric sizes → US waist (pants)
const LATAM_TO_US_WAIST = {
  36: '28', 38: '30', 40: '32', 42: '34',
  44: '36', 46: '38', 48: '40', 50: '42',
};

// EU numeric sizes → US waist (pants)
const EU_TO_US_WAIST = {
  44: '28', 46: '30', 48: '32', 50: '34',
  52: '36', 54: '38', 56: '40', 58: '42',
};

// US waist → S/M/L/XL (used by MUJI and similar)
const US_WAIST_TO_SIZE = {
  28: 'XS', 29: 'XS',
  30: 'S',  31: 'S',
  32: 'M',  33: 'M',
  34: 'L',  35: 'L',
  36: 'XL', 37: 'XL',
  38: 'XXL', 40: 'XXL',
};

function convertLatamToUS(latamSize) {
  const size = parseInt(latamSize, 10);
  const waist = LATAM_TO_US_WAIST[size];
  if (!waist) {
    return { waist: null, note: `Talla LATAM ${latamSize} no encontrada en tabla. Ingresá manualmente.` };
  }
  return { waist, note: `LATAM ${size} → US waist ${waist}` };
}

function convertEUToUS(euSize) {
  const size = parseInt(euSize, 10);
  const waist = EU_TO_US_WAIST[size];
  if (!waist) {
    return { waist: null, note: `Talla EU ${euSize} no encontrada en tabla. Ingresá manualmente.` };
  }
  return { waist, note: `EU ${size} → US waist ${waist}` };
}

function convertUSWaistToAlpha(usWaist) {
  const w = parseInt(usWaist, 10);
  return US_WAIST_TO_SIZE[w] || 'M';
}

module.exports = { convertLatamToUS, convertEUToUS, convertUSWaistToAlpha };
