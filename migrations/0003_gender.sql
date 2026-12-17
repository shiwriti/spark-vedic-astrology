-- Gender on each profile. Kundali matching pairs a female profile (bride) with a male profile (groom).
-- Existing profiles stay NULL until edited, and are left out of matching until then.
ALTER TABLE profiles ADD COLUMN gender TEXT CHECK (gender IN ('female','male'));
