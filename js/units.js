/* Lengths: showing them and reading what someone types. Stored values are metres. */
(function (root) {
  'use strict';

  const INCH = 0.0254, FOOT = 0.3048;

  const gcd = (a, b) => (b ? gcd(b, a % b) : a);

  /* precision: for feet, the parts an inch is cut into (1, 2, 4 ... 64);
     for metres, how many decimal places (2, 3 or 4). */
  function formatLength(m, units, precision) {
    if (units !== 'ft') return `${m.toFixed(precision >= 2 && precision <= 4 ? precision : 2)} m`;
    const parts = [1, 2, 4, 8, 16, 32, 64].includes(precision) ? precision : 16;
    const total = Math.round((Math.abs(m) / INCH) * parts);
    const feet = Math.floor(total / (12 * parts));
    const rest = total - feet * 12 * parts;
    const inches = Math.floor(rest / parts);
    let fraction = '';
    if (rest % parts) {
      const d = gcd(rest % parts, parts);
      fraction = ` ${(rest % parts) / d}/${parts / d}`;
    }
    return `${m < 0 && total ? '-' : ''}${feet}′ ${inches}${fraction}″`;
  }

  const formatArea = (m2, units) => (units === 'ft' ? `${Math.round(m2 / (FOOT * FOOT))} sq ft` : `${m2.toFixed(1)} m²`);

  const number = '(\\d+(?:\\.\\d+)?|\\.\\d+)';
  /* "6", "6.5", "1/2", "6 1/2" or "6-1/2" */
  function amount(text) {
    const m = text.trim().match(/^(?:(\d+(?:\.\d+)?|\.\d+)(?:$|[\s-]+(?=\d+\/)))?(?:(\d+)\/(\d+))?$/);
    if (!m || (m[1] === undefined && m[2] === undefined) || m[3] === '0') return NaN;
    return Number(m[1] || 0) + (m[2] ? Number(m[2]) / Number(m[3]) : 0);
  }

  /* Metres from typed text, or NaN. A bare number is metres or feet, as the project is. */
  function parseLength(text, units) {
    const s = String(text).toLowerCase().trim().replace(/,/g, '.')
      .replace(/[’‘′]/g, "'").replace(/[”“″]/g, '"').replace(/''/g, '"')
      .replace(/\b(feet|foot|ft)\b\.?/g, "'").replace(/(\d)\s*(feet|foot|ft)\b\.?/g, "$1'")
      .replace(/(\d|\s)\s*(inches|inch|in)\b\.?/g, '$1"');
    if (!s) return NaN;

    const metric = s.match(new RegExp(`^${number}\\s*(mm|cm|m)$`));
    if (metric) return Number(metric[1]) * { mm: 0.001, cm: 0.01, m: 1 }[metric[2]];

    const feet = s.match(/^([^'"]+)'\s*-?\s*([^'"]*)"?$/);
    if (feet) {
      const inches = feet[2].trim() ? amount(feet[2]) : 0;
      return amount(feet[1]) * FOOT + inches * INCH;
    }
    if (s.endsWith('"')) return amount(s.slice(0, -1)) * INCH;

    const dashed = units === 'ft' && s.match(/^(\d+)\s*-\s*(\d+(?:\s+\d+\/\d+)?)$/); // 12-6
    if (dashed) return Number(dashed[1]) * FOOT + amount(dashed[2]) * INCH;

    const bare = amount(s);
    if (units !== 'ft') return bare;
    return bare * (s.includes('/') ? INCH : FOOT); // a lone fraction means inches
  }

  /* Wall thickness is spoken of in inches or centimetres, so a bare number is that. */
  const THICKNESS = { ft: [4.5, 6, 6.5, 8, 12].map((n) => n * INCH), m: [0.1, 0.15, 0.2, 0.3] };
  const usualThickness = (units) => (units === 'ft' ? 6 * INCH : 0.15);

  function formatThickness(m, units) {
    if (units !== 'ft') return `${Number((m * 100).toFixed(1))} cm`;
    const total = Math.round((m / INCH) * 16);
    const rest = total % 16, d = gcd(rest, 16);
    const fraction = rest ? `${rest / d}/${16 / d}` : '';
    return `${[Math.floor(total / 16) || '', fraction].filter(Boolean).join(' ') || 0}"`;
  }

  function parseThickness(text, units) {
    const bare = amount(String(text).trim().replace(/,/g, '.'));
    return Number.isNaN(bare) ? parseLength(text, units) : bare * (units === 'ft' ? INCH : 0.01);
  }

  /* The choices offered for a new project. Values are metres. */
  const SQUARES = {
    ft: [['1 inch', INCH], ['3 inches', 3 * INCH], ['6 inches', 6 * INCH], ['1 foot', FOOT], ['2 feet', 2 * FOOT], ['5 feet', 5 * FOOT]],
    m: [['1 cm', 0.01], ['5 cm', 0.05], ['10 cm', 0.1], ['25 cm', 0.25], ['50 cm', 0.5], ['1 m', 1]],
  };
  const PRECISION = {
    ft: [['1 inch', 1], ['1/2 inch', 2], ['1/4 inch', 4], ['1/8 inch', 8], ['1/16 inch', 16], ['1/32 inch', 32], ['1/64 inch', 64]],
    m: [['1 cm', 2], ['1 mm', 3], ['0.1 mm', 4]],
  };
  const smallest = (units, precision) => (units === 'ft' ? INCH / (precision || 16) : 10 ** -(precision || 2));

  /* Where drawn lines land: the whole square, part of it, or the smallest measurement. */
  function snapStep(units, square, snap, precision) {
    const least = smallest(units, precision);
    if (snap === 'small') return least;
    return Math.max(least, square / ({ half: 2, quarter: 4 }[snap] || 1));
  }

  const Units = { INCH, FOOT, formatLength, formatArea, parseLength, THICKNESS, usualThickness, formatThickness, parseThickness, SQUARES, PRECISION, smallest, snapStep };

  if (typeof module !== 'undefined' && module.exports) module.exports = Units;
  else root.Units = Units;
})(this);
