# Typegres Notes

A browser-only demo of client-authored Typegres queries crossing a real Cap’n Web RPC boundary. The remote side runs PostgreSQL in WASM via PGlite and exposes only user-scoped capabilities.

```sh
npm install
npm run dev
```

The SQL history panel records the statements Typegres sends to PGlite. The database is in-memory and resets when the page reloads.
