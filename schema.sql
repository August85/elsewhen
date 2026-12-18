CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE IF NOT EXISTS historical_event(
 id text PRIMARY KEY, year integer NOT NULL, title text NOT NULL,
 location geometry(Point,4326) NOT NULL, document jsonb NOT NULL);
CREATE INDEX IF NOT EXISTS event_geo ON historical_event USING gist(location);
CREATE INDEX IF NOT EXISTS event_date ON historical_event(year);
CREATE TABLE IF NOT EXISTS event_edge(
 event_id text REFERENCES historical_event(id) ON DELETE CASCADE,
 predicate text NOT NULL,target_id text NOT NULL,PRIMARY KEY(event_id,predicate,target_id));
CREATE INDEX IF NOT EXISTS related ON event_edge(target_id);
CREATE TABLE IF NOT EXISTS baseline(
 country char(3),year int,population bigint,gdp_usd double precision,
 life_expectancy real,urban_percent real,PRIMARY KEY(country,year));
