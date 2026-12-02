-- V3: add the product embedding column as MEDIUMTEXT.
-- MEDIUMTEXT holds up to 16 MB per row, which is enough for the string
-- representation of an embedding, while avoiding the overhead of LONGTEXT.

ALTER TABLE product ADD COLUMN embedding MEDIUMTEXT;
