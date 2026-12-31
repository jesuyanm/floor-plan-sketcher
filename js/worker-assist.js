/* The assistant's thinking, off the page's thread. It is told which of the app's scripts to load, so the list is
   kept in one place (index.html). Anything that goes wrong is said, and the page then does the work itself. */
'use strict';
self.window = self;
let loaded = false;
self.onmessage = ({ data }) => {
  try {
    if (!loaded) { importScripts(...data.scripts); loaded = true; }
    if (!data.job) return; // only getting ready
    const result = self.Pipeline.run(data.job, (progress) => self.postMessage({ id: data.id, progress }));
    self.postMessage({ id: data.id, result });
  } catch (error) {
    self.postMessage({ id: data.id, error: String((error && error.stack) || error) });
  }
};
