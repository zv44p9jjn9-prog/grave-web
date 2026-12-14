# GRAVE admin portal (thesis prototype)

React + Vite, served by a Cloudflare Worker, with data in Cloudflare D1.

## Put it online
In the Cloudflare dashboard, import this repository under Workers & Pages with build command
`npm run build` and deploy command `npx wrangler deploy`. The app creates its tables and demo
records on first use. **Sign up straight away**: the first account becomes the administrator.

## Run on your computer
`npm run build && npm run api` and open http://127.0.0.1:8787

## Prototype limits
- No email: no address confirmation and no "forgot password".
- Password hashing is set low to suit the free plan. Do not store real personal data.
