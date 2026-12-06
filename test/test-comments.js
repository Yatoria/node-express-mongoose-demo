'use strict';

/**
 * Module dependencies.
 */

const mongoose = require('mongoose');
const test = require('tape');
const request = require('supertest');
const app = require('../server');
const { cleanup } = require('./helper');
const User = mongoose.model('User');
const Article = mongoose.model('Article');
const agent = request.agent(app);

const _user = {
  email: 'foo@email.com',
  name: 'Foo bar',
  username: 'foobar',
  password: 'foobar'
};

let articleUrl;

test('Clean up', cleanup);

test('Create user', async () => {
  const user = new User(_user);
  return await user.save();
});

test('User login', t => {
  agent
    .post('/users/session')
    .field('email', _user.email)
    .field('password', _user.password)
    .expect('Location', '/')
    .end(t.end);
});

test('Create article', t => {
  agent
    .post('/articles')
    .field('title', 'foo')
    .field('body', 'bar')
    .expect(302)
    .expect('Location', /\/articles\//)
    .end((err, res) => {
      articleUrl = res && res.headers.location;
      t.end(err);
    });
});

test('POST /articles/:id/comments - comment over 1000 chars - should redirect back without saving', t => {
  agent
    .post(`${articleUrl}/comments`)
    .field('body', 'a'.repeat(1001))
    .expect(302)
    .expect('Location', articleUrl)
    .end(async err => {
      const article = await Article.findOne().exec();
      t.ifError(err);
      t.same(article.comments.length, 0, 'Comment should not be saved');
      t.end();
    });
});

test('GET /articles/:id - should display the validation error', t => {
  agent
    .get(articleUrl)
    .expect(200)
    .expect(/Comment cannot be longer than 1000 characters/)
    .end(t.end);
});

test('GET /articles - server should still respond after a rejected comment', t => {
  request(app)
    .get('/articles')
    .expect(200)
    .end(t.end);
});

test('Clean up', cleanup);

test.onFinish(() => process.exit(0));
