/* Who this device is treated as, and what starts switched on for them. Nothing here is security:
   the site is public and cannot tell who is using it, so no level unlocks anything another lacks.
   It only chooses defaults. Real owner, tester and subscriber roles must be decided by the server. */
(function (root) {
  'use strict';
  const STORE = 'floorplan.testing';
  const LEVELS = {
    public: { ai: false },
    testing: { ai: true }, // the owner's own devices: open the app once with ?testing=on
  };

  try {
    const asked = new URLSearchParams(root.location.search).get('testing');
    if (asked === 'on') root.localStorage.setItem(STORE, '1');
    if (asked === 'off') root.localStorage.removeItem(STORE);
  } catch { /* no address or no storage: an ordinary visitor */ }

  const level = () => { try { return root.localStorage.getItem(STORE) ? 'testing' : 'public'; } catch { return 'public'; } };
  const defaultFor = (feature) => !!LEVELS[level()][feature];

  const api = { level, defaultFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Access = api;
})(this);
