# GRAVE admin portal (thesis prototype)

React + Vite, served by a Cloudflare Worker, with data in Cloudflare D1.

## Put a copy online (your own Cloudflare account)
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/zv44p9jjn9-prog/grave-web)

The button creates the database for you.

If you connect the repository by hand instead (Workers & Pages, build command `npm run build`,
deploy command `npx wrangler deploy`), first add the **D1: Edit** permission to the API token that
Workers Builds uses. Its default token cannot create databases.

The app creates its tables and sample records on first use. **Sign up straight away**: the first
account becomes the administrator.

A copy's map QR codes, and the phone app, still point to the original web address.

## Run on your computer
`npm run build && npm run api` and open http://127.0.0.1:8787

## Prototype limits
- No email: no address confirmation and no "forgot password".
- Password hashing is set low to suit the free plan. Do not store real personal data.
