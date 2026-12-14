# GRAVE admin portal (thesis prototype)

React + Vite, served by a Cloudflare Worker, with data in Cloudflare D1.

## Put it online
```
npm ci
npx wrangler login
npm run deploy      # builds, uploads, and creates the grave-db database
npm run db:remote   # creates the tables
npm run db:sample   # optional demo records
```
Then open the address shown and **sign up straight away**: the first account becomes the administrator.

## Run on your computer
`npm run db:local`, then `npm run build && npm run api` and open http://127.0.0.1:8787

## Prototype limits
- No email: no address confirmation and no "forgot password".
- Password hashing is set low to suit the free plan. Do not store real personal data.
