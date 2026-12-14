--
-- PostgreSQL database cluster dump
--

\restrict 4U0wrKmJqaOgE93xDdU7TqArHE11755bmhywb04JGuEYtx24F4A34YGkbf74OEW

SET default_transaction_read_only = off;

SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;

--
-- Roles
--

CREATE ROLE astra;
ALTER ROLE astra WITH SUPERUSER INHERIT CREATEROLE CREATEDB LOGIN REPLICATION BYPASSRLS PASSWORD 'SCRAM-SHA-256$4096:61uhng67+14etGnCfwV5Ew==$GNJyZg5gmKhz2sAcJnCkOGt8PNm4bB9dz87zr9PY6oc=:udaYb1/Gm0uHy7X5ecGdplRte1zu6ORGfd4a/eCGw8Q=';

--
-- User Configurations
--








\unrestrict 4U0wrKmJqaOgE93xDdU7TqArHE11755bmhywb04JGuEYtx24F4A34YGkbf74OEW

--
-- PostgreSQL database cluster dump complete
--

