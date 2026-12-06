'use strict';

/**
 * Module dependencies.
 */

const { wrap: async } = require('co');

/**
 * Load comment
 */

exports.load = function(req, res, next, id) {
  req.comment = req.article.comments.find(comment => comment.id === id);

  if (!req.comment) return next(new Error('Comment not found'));
  next();
};

/**
 * Create comment
 */

exports.create = async(function*(req, res, next) {
  const article = req.article;
  try {
    yield article.addComment(req.user, req.body);
  } catch (err) {
    if (err.name !== 'ValidationError') return next(err);
    req.flash('error', Object.values(err.errors).map(e => e.message));
  }
  res.redirect(`/articles/${article._id}`);
});

/**
 * Delete comment
 */

exports.destroy = async(function*(req, res, next) {
  try {
    yield req.article.removeComment(req.params.commentId);
  } catch (err) {
    return next(err);
  }
  req.flash('info', 'Removed comment');
  res.redirect(`/articles/${req.article.id}`);
});
