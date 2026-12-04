-- Add direct-link-only profile visibility.
ALTER TYPE "ProfileVisibility" ADD VALUE IF NOT EXISTS 'UNLISTED';

-- Stop case variants of the same username from being claimed.
-- Abort safely if existing rows already collide; do not rename user accounts
-- automatically because that would silently change their public identity.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "Profile"
    GROUP BY lower("username")
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Cannot create case-insensitive username index: duplicate usernames exist when compared without case. Resolve the collisions before retrying this migration.';
  END IF;
END
$$;

CREATE UNIQUE INDEX "Profile_username_lower_key"
  ON "Profile" (lower("username"));
