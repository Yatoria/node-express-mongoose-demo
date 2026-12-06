# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Demo blog app (users, articles, embedded comments, tags) built with Express 4, Mongoose 5, Passport and Pug. Server-rendered HTML, no frontend build step. Plain CommonJS with `'use strict'`, no transpilation (`.babelrc` has no presets).

## Commands

```sh
npm install
cp .env.example .env        # OAuth client IDs/secrets + MONGODB_URL
npm start                   # nodemon, NODE_ENV=development, http://localhost:3000
npm test                    # NODE_ENV=test, runs every test/test-*.js with babel-tape-runner
npm run prod                # pm2-runtime with ecosystem.config.js (2 instances)
```

- Run a single test file: `npx cross-env NODE_ENV=test npx babel-tape-runner test/test-articles-create.js`
- Lint (no npm script, config in `.eslintrc`, Prettier with single quotes enforced through ESLint): `npx eslint .`
- A running MongoDB is required, including for tests. Defaults: `mongodb://localhost/noobjs_dev` (dev) and `mongodb://localhost/noobjs_test` (test); `MONGODB_URL` overrides both. Tests wipe the `User` and `Article` collections, so never point them at a dev DB.
- Docker: `docker-compose up -d` starts the app (`docker/node/Dockerfile`) plus `mongo:5`. Tests inside Docker: `docker-compose exec -e MONGODB_URL=mongodb://mongo:27017/noobjs_test node npm test`.
- Passport strategies are registered at startup, so the OAuth env vars (`TWITTER_*`, `GITHUB_*`, `LINKEDIN_*`, `GOOGLE_*`) must be set (any dummy value works, CI uses `"xxx"`).

## Architecture

Bootstrap order in `server.js` matters:
1. Every file in `app/models/` is required so schemas register with Mongoose. Controllers, passport config and tests then fetch models with `mongoose.model('Article')` rather than importing the model file.
2. `config/passport.js` (strategies in `config/passport/*.js`, session (de)serialization via `User.load`).
3. `config/express.js` (middleware stack).
4. `config/routes.js` (all routes, `app.param` loaders, error handlers).
5. Mongo connection; `app.listen` is only called on `open` and is skipped when `NODE_ENV=test`. `server.js` exports `app`, which tests drive with supertest.

Configuration: `config/index.js` picks `config/env/{development,test,production}.js` from `NODE_ENV` and merges shared defaults (`root`, `notifier`). Production OAuth callback URLs are hardcoded to the fly.io domain.

Request flow conventions:
- `app.param('id', articles.load)`, `app.param('userId', users.load)`, `app.param('commentId', comments.load)` populate `req.article`, `req.profile`, `req.comment` before handlers. Authorization middlewares in `config/middlewares/authorization.js` rely on those (`requiresLogin`, then `article.hasAuthorization` / `comment.hasAuthorization`).
- Controllers wrap generator functions with `co.wrap` (imported as `async`) and `yield` promises. Keep that style when editing existing controllers.
- Models expose `statics.load` / `statics.list` (with populate and pagination options) and instance methods such as `uploadAndSave`, `addComment`, `removeComment`. Comments are an embedded array on `Article`, not a separate collection. `addComment` triggers an email notification through `app/mailer` (notifier/Postmark).
- Error handler in `config/routes.js`: errors whose message contains `not found` or `Cast to ObjectId failed` become 404; `ValidationError` becomes 422; anything else 500. The `load` functions rely on this by calling `next(new Error('... not found'))`.
- Forms use `_method` in the body for PUT/DELETE (custom `method-override`), and `multer` parses a single `image` field on every request (image upload to S3 is commented out in the Article model).
- CSRF (`csurf`) and the `csrf_token` / `paginate` view locals are only enabled outside `test`, so tests can POST without tokens. Sessions are stored in MongoDB via `connect-mongo`.

Views: Pug templates in `app/views/`, layout in `layouts/default.pug`; `view-helpers` provides mobile detection, hence the `*.mobile.pug` variants.

## Tests

Tape + supertest, in `test/test-*.js`. Each file requires `../server`, runs tests sequentially against a real database, starts and ends with `cleanup` from `test/helper.js`, and must finish with `test.onFinish(() => process.exit(0))` because the Mongo connection keeps the process alive. Login in tests goes through `request.agent(app)` posting to `/users/session`.

## Version mismatches to be aware of

`package.json` pins `engines.node` to 24.7.0, the CI workflow (`.github/workflows/test.yml`) tests Node 18/19 with MongoDB 5/6, and the Docker dev image uses `node:16-alpine`. Mongoose is still 5.x (callback-style `connect` options, `keepAlive`, etc.).
