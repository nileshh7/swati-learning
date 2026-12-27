// Just enough of a browser to load the game's code in node. Import it before app/engine.js.
globalThis.window = globalThis;
globalThis.document = { addEventListener() {} };
globalThis.Audio = class {};
