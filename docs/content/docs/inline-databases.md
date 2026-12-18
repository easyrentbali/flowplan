---
keywords: inline, Datenbank, Slash, Seitenvorschau, Breite
---

# Inline-Datenbanken

Erstelle bearbeitbare Tabellen direkt in Dokumenten und Datenbankeinträgen, mit ihrer übergeordneten Seite oder ihrem Eintrag verbunden.

## Inline-Datenbank erstellen {since=0.15.1}

Gib in einem Dokument oder im Inhalt eines Datenbankeintrags `/database` ein und wähle **Datenbank → Neue Inline-Datenbank erstellen**. Gib den Datenbanknamen ein, wähle die Darstellung mit denselben Karten wie unter **Ansicht hinzufügen** und benenne die Ansicht. **Datenbank erstellen** fügt sie am Cursor ein, ohne die Seite zu verlassen. **Abbrechen** erstellt keine Datenbank. Standard ist eine Tabelle mit **Titel** und **Status**; ein Board gruppiert nach Status, Kalender und Zeitleiste bekommen zusätzlich ein Datumsfeld. Eine bestehende Datenbank lässt sich weiterhin als verknüpfte Ansicht einfügen.

Die neue Datenbank liegt als Unterseite beim Dokument oder Eintrag. Verschieben, Papierkorb und Wiederherstellen der übergeordneten Seite nehmen sie mit. Das Entfernen des Blocks, auch mit der Rücktaste, entfernt nur die Referenz. Datenbank und Einträge bleiben erhalten; Rückgängig stellt den Block wieder her.

### Seitenvorschau vergrößern {since=0.15.1}

Ziehe den linken Rand der Eintragsvorschau, um ihre Breite zu ändern. Der Trenner unterstützt auch die Pfeiltasten; Doppelklick oder Pos1 setzt die Breite zurück. Flowplan merkt sie sich auf dem Gerät beim Schließen, erneuten Öffnen und Neuladen, mit derselben Einstellung wie das angedockte Eintragsfenster. Dialoghintergründe werden nicht weichgezeichnet.

Die gespeicherte Breite gilt auch beim Öffnen eines anderen Eintrags oder einer verschachtelten Vorschau; bereits geöffnete Vorschauen teilen die aktuelle Geräteeinstellung.
