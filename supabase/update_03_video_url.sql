-- Update 3: Erklärvideo pro Übung (Pfad zur Videodatei in der App, z. B. "videos/decke.mp4").
-- Wird von Claude gepflegt; Abstimmungen zum Ändern der Übung lassen das Feld unverändert.

alter table exercises add column if not exists video_url text;
