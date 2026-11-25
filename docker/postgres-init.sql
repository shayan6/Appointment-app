-- Runs once, on first start of an empty volume.
-- Separate database for integration tests so they never touch dev data.
CREATE DATABASE appt_test OWNER appt;
