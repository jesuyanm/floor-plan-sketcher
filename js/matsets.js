/* Written by tools/get_library_assets.py: the library's photographed surfaces. `tile` is the metres one copy of the
   picture covers, `average` its colour to the eye and `light` the same in linear light. */
(function (root) {
  'use strict';
  const MatSets = {
    white_oak: { tile: 0.5, average: '#907963', light: [0.2803, 0.1926, 0.124] },
    red_oak: { tile: 1.0, average: '#c3ab91', light: [0.5464, 0.4084, 0.2848] },
    black_oak: { tile: 1.0, average: '#6b6158', light: [0.148, 0.1205, 0.0966] },
    silver_oak: { tile: 1.0, average: '#ddbf9f', light: [0.7195, 0.5186, 0.3444] },
    washed_oak: { tile: 1.0, average: '#ceb7a2', light: [0.6183, 0.473, 0.3628] },
    mocha_oak: { tile: 1.0, average: '#a3988a', light: [0.3646, 0.3131, 0.2526] },
    american_walnut: { tile: 1.0, average: '#736e6a', light: [0.1708, 0.1565, 0.1432] },
    black_walnut: { tile: 1.0, average: '#ac957f', light: [0.4114, 0.2997, 0.2124] },
    european_walnut: { tile: 1.0, average: '#ab8970', light: [0.4065, 0.2508, 0.1613] },
    smoked_walnut: { tile: 1.0, average: '#bc9b7f', light: [0.5002, 0.3262, 0.2111] },
    natural_walnut: { tile: 1.0, average: '#8a7f73', light: [0.2522, 0.2127, 0.1726] },
    ash: { tile: 1.0, average: '#ad957d', light: [0.4159, 0.2994, 0.2053] },
    white_maple: { tile: 1.0, average: '#e3d4b9', light: [0.7693, 0.6594, 0.4844] },
    cherry: { tile: 1.0, average: '#e0b084', light: [0.7474, 0.4321, 0.2301] },
    teak: { tile: 1.0, average: '#b08257', light: [0.4333, 0.2249, 0.0953] },
    bamboo: { tile: 1.0, average: '#d2ad81', light: [0.6469, 0.4197, 0.2181] },
    sapele: { tile: 1.0, average: '#b37459', light: [0.4494, 0.1759, 0.099] },
    rosewood: { tile: 1.0, average: '#b37956', light: [0.45, 0.1919, 0.0939] },
    olive: { tile: 1.0, average: '#d8b898', light: [0.6898, 0.4792, 0.3141] },
    plywood: { tile: 0.5, average: '#7f6242', light: [0.2135, 0.1221, 0.0548] },
    linen: { tile: 0.271, average: '#92acce', light: [0.2867, 0.4108, 0.6157] },
    boucle: { tile: 0.315, average: '#877d71', light: [0.2434, 0.2056, 0.1659] },
    velvet: { tile: 0.284, average: '#ae2e47', light: [0.4223, 0.0269, 0.063] },
    denim: { tile: 0.271, average: '#3c5978', light: [0.0454, 0.1009, 0.1885] },
    herringbone_wool: { tile: 0.27, average: '#7a7672', light: [0.1955, 0.1808, 0.1683] },
    leather_brown: { tile: 0.4, average: '#522e11', light: [0.0834, 0.0272, 0.0056] },
    leather_white: { tile: 0.3, average: '#969380', light: [0.3032, 0.2903, 0.2156] },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = MatSets;
  else root.MatSets = MatSets;
})(this);
