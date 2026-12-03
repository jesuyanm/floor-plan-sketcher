/* A one-off clean start: plans and sign-in kept in this browser from before the reset are cleared once.
   Change RESET to start everyone fresh again. */
(function () {
  'use strict';
  const RESET = '2026-12-02', FLAG = 'floorplan.reset';
  const KEEP = ['floorplan.finger.v1', FLAG];
  try {
    if (localStorage.getItem(FLAG) === RESET) return;
    Object.keys(localStorage).filter((k) => k.startsWith('floorplan.') && !KEEP.includes(k)).forEach((k) => localStorage.removeItem(k));
    if (window.indexedDB) indexedDB.deleteDatabase('floorplan-backups');
    localStorage.setItem(FLAG, RESET);
  } catch { /* storage not available: nothing to clear */ }
})();
