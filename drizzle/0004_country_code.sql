-- Hasta ahora solo se guardaban incendios de España. El valor por defecto marca
-- los existentes y los que cree la versión anterior hasta que se despliegue la nueva.
ALTER TABLE fire_events ADD COLUMN country_code TEXT DEFAULT 'ES';
CREATE INDEX idx_fire_events_country ON fire_events(country_code, status);
CREATE INDEX idx_fire_events_position ON fire_events(centroid_lat, centroid_lon);
CREATE INDEX idx_fire_events_last_detected ON fire_events(last_detected_at);
