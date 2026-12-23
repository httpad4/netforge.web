'use strict';

const express = require('express');
const db = require('../db.js');

const router = express.Router();

// GET /api/catalog - published module + lesson titles for global header search
router.get('/catalog', (req, res, next) => {
  try {
    const modules = db
      .prepare(
        `SELECT m.slug, m.title, m.description, m.sort_order,
                (SELECT COUNT(*) FROM lessons l WHERE l.module_id = m.id AND l.is_published = 1) AS total_lessons,
                (SELECT l.slug FROM lessons l WHERE l.module_id = m.id AND l.is_published = 1 ORDER BY l.sort_order LIMIT 1) AS first_lesson_slug
         FROM modules m
         WHERE m.is_published = 1
         ORDER BY m.sort_order`
      )
      .all();

    const lessons = db
      .prepare(
        `SELECT l.slug, l.title, l.lesson_type, l.sort_order,
                m.slug AS module_slug, m.title AS module_title
         FROM lessons l
         JOIN modules m ON m.id = l.module_id
         WHERE l.is_published = 1 AND m.is_published = 1
         ORDER BY m.sort_order, l.sort_order`
      )
      .all();

    res.json({ modules, lessons });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
