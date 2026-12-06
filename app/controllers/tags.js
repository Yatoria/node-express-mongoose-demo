'use strict';

/**
 * Module dependencies.
 */

const mongoose = require('mongoose');
const { wrap: async } = require('co');
const Article = mongoose.model('Article');

/**
 * List items tagged with a tag
 */

exports.index = async(function*(req, res, next) {
  const criteria = { tags: req.params.tag };
  const page = (req.params.page > 0 ? req.params.page : 1) - 1;
  const limit = 30;
  const options = {
    limit: limit,
    page: page,
    criteria: criteria
  };

  let articles, count;
  try {
    articles = yield Article.list(options);
    count = yield Article.countDocuments(criteria);
  } catch (err) {
    return next(err);
  }

  res.render('articles/index', {
    title: 'Articles tagged ' + req.params.tag,
    articles: articles,
    page: page + 1,
    pages: Math.ceil(count / limit)
  });
});
