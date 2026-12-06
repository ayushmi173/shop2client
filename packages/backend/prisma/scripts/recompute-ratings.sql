-- Recompute averageRating / totalReviews on every worker profile from the
-- APPROVED reviews that are visible to customers. Safe to run repeatedly:
-- running it twice produces the same values (idempotent).
--
-- Usage: psql "$DATABASE_URL" -f prisma/scripts/recompute-ratings.sql

UPDATE worker_profiles wp
SET "averageRating" = COALESCE(r.avg_rating, 0),
    "totalReviews" = COALESCE(r.review_count, 0)
FROM (
  SELECT u.id AS user_id,
         ROUND(AVG(rv.rating)::numeric, 2) AS avg_rating,
         COUNT(rv.id) AS review_count
  FROM users u
  LEFT JOIN reviews rv
    ON rv."targetId" = u.id
   AND rv.status = 'APPROVED'
   AND rv."deletedAt" IS NULL
  GROUP BY u.id
) r
WHERE wp."userId" = r.user_id;
