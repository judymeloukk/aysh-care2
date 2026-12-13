# Susanah: Database and automated tests

Written by Susanah in their own words before the web defense (14 December 2026).

## My part

_Write two or three sentences: what you are responsible for in Aysh Care._

## How it works

1. The main tables and relations in `prisma/schema.prisma`, including the many-to-many through `order_items`.

   _Your explanation:_

2. Two CHECK constraints in the migration and two indexes, and why each one is there.

   _Your explanation:_

3. What the API integration tests and the Playwright tests check, and how CI runs them.

   _Your explanation:_

## What I checked on the live site

Tick each line you checked yourself (`- [x]`) and add a note if something looked wrong.

- [ ] The latest run on GitHub → Actions is green.
- [ ] `/api/v1/products?page=2&pageSize=5` returns page 2.
- [ ] The ERD in `docs/diagrams/` matches the tables in the schema.
- [ ] I can find a refresh-token test in `tests/api/auth.test.ts`.

## A question I expect, and my answer

_Question:_

_Answer:_
