/* Who is signed in here, and what starts switched on for them. Only defaults come from this: what anyone may
   actually reach is decided by the server, which checks the account on every request. */
(function (root) {
  'use strict';
  const SESSION = 'floorplan.account.v1';
  const LEVELS = {
    visitor: { ai: false },
    tester: { ai: false },
    owner: { ai: true },
  };

  const session = () => { try { return JSON.parse(root.localStorage.getItem(SESSION)) || null; } catch { return null; } };
  const level = () => { const s = session(); return s && s.token ? (s.role === 'owner' ? 'owner' : 'tester') : 'visitor'; };
  const token = () => { const s = session(); return (s && s.token) || ''; };
  const defaultFor = (feature) => !!LEVELS[level()][feature];

  const api = { level, token, defaultFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Access = api;
})(this);
