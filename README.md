# Agent-Ready Commerce Validator

Original project by Aswan Alhamdani — [AswanAlhamdani.com](https://aswanalhamdani.com/) · [ORCID iD](https://orcid.org/0009-0004-0637-9135)

[![DOI 10.5281/zenodo.25810269](https://zenodo.org/badge/DOI/10.5281/zenodo.25810269.svg)](https://doi.org/10.5281/zenodo.25810269)

Would you let a shopping assistant order a $4,114 turbo? This local JavaScript demo checks the buyer's request against catalog, stock, offer and checkout data. It explains why an order should stop, which question to ask, or whether all seven checks passed.

![Dashboard with the wrong engine and missing deposit](dashboard.png)

## Try it in a minute

Download the repository ZIP, extract it and open **index.html** in a modern browser. No install or server needed. Choose the turbo and try the matching order with a deposit, or open **Edit JSON** and change one field at a time. Reset restores all six fictional proposals. Export report saves the decisions, names, SKUs and check messages as JSON. Keep private data out of screenshots and exports.

## Run locally

Use Node 22.13+ or 24. There are no third-party runtime dependencies.

```sh
node --test
node cli.js sample.json > report.json
```

Exit codes are 0 for all ready, 1 for any Ask or Block, and 2 for invalid input or read errors. The demo intentionally exits 1. Omit the filename to read stdin. Import `validate` from `./validator.js` for the same report in JavaScript.

The six examples return **4 Block, 1 Ask, 1 Ready**. The score is 35/42 checks passed, rounded down to 83%. A single Block overrides any Ask. Only seven passes yield Ready. The score always rounds down to a whole percentage. Only a perfect run displays 100%. The percentage never authorizes a purchase.

## Input contract

Start with [sample.json](sample.json). Supply one `asOf` UTC snapshot timestamp and an `items` array of 1–1000 objects. Both timestamps use YYYY-MM-DDTHH:mm:ssZ. Use one proposal per distinct SKU per run. Compare alternative scenarios in separate runs. Each order is for one unit. Omit quantity or set it to the number 1 on the item and checkout. Other values block the order.

| Check | Fields and policy |
| --- | --- |
| Identity | Nonblank strings for sku, name, mpn and spec. SKUs must be unique after trimming, case sensitive. |
| Fitment | fits is an array of approved exact vehicle strings or the explicit string "universal". Missing vehicle for a known list means Ask. An unknown fitment list blocks. |
| Inventory | stock is a positive integer. updated must be within 0–15 minutes before asOf, inclusive. This example threshold is configurable in the source. |
| Pricing | price is a positive integer in US cents. core is the required upfront deposit in cents, zero if none. Both and their sum must be safe integers. |
| Variant | variants is null for a fixed product or an array of valid strings. selection must match an option when required. For a fixed product, leave selection empty, null or omitted on both the item and checkout. |
| Offer | offer.sku, offer.price, offer.currency (USD) and boolean offer.available must match the catalog and stock. This is a normalized offer, not raw JSON-LD. |
| Checkout | checkout.sku and checkout.currency must match. checkout.total equals price + core for one unit before tax and shipping. checkout.core must match and checkout.locked must be true for a required deposit. checkout.selection must match the chosen option for configurable products. |

An unanswered variant can affect two checks. A missing option in both buyer and cart prompts a question. A conflicting cart selection blocks. The matching turbo demo models a different buyer and a corrected subtotal. Never rewrite a real buyer's vehicle to make an order pass.

## Development

Edit validator.js for shared rules, dashboard.html and dashboard.js for presentation, and sample.json for fixtures. Run `node build.js` to regenerate index.html and `node --test` for regression tests. Commit the generated file alongside source changes. GitHub Actions checks both tests and build drift.

## Scope

This is a deterministic teaching example with fictional data. It trusts the supplied reference records and checks consistency. It cannot prove an application is correct, enforce a cart lock, reserve inventory, or submit orders. Production integrations need authoritative data and server-side revalidation. No AI model, network connection or credentials are involved. This is not a UCP conformance test.

[UCP samples](https://github.com/Universal-Commerce-Protocol/samples) · [Shopify carts and checkout](https://shopify.dev/docs/agents/carts-and-checkout)

Built by Aswan Alhamdani.

## Pricing example

The $4,114 base price and $500 refundable core charge use a [remanufactured 6.7L turbo with actuator](https://lincolndieselspecialties.com/i-23856799-holset-reman-turbocharger-w-actuator-he300vg-cummins-ram-6-7l-2019-2024.html) as a retail reference. Expected upfront subtotal is $4,614. Prices can change. The truck, compatibility records and cart errors are invented for testing. No retailer checkout was tested.

## License

Original code and documentation are covered by the [Aswan Alhamdani Visible Attribution License 1.0](LICENSE). Keep the linked credit visible in modified and hosted versions. Versions through 1.1.0 retain their [MIT terms](LICENSE-MIT-previous.txt).
