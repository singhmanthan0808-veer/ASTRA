--
-- PostgreSQL database cluster dump
--

\restrict UJcLgeDbEARhfk7xR4OWlWKe7YsgtYoyZ6vGYOhEIZpgI6YEd1F4tpYzzVSrvkc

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








\unrestrict UJcLgeDbEARhfk7xR4OWlWKe7YsgtYoyZ6vGYOhEIZpgI6YEd1F4tpYzzVSrvkc

--
-- PostgreSQL database cluster dump complete
--

