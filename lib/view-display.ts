import type { View } from "./types";
// i18n-table: 1 – [German, English] pairs
export const viewTypeNames: Record<View["type"], [string, string]> = {
  table: ["Tabelle", "Table"],
  board: ["Board", "Board"],
  calendar: ["Kalender", "Calendar"],
  gallery: ["Galerie", "Gallery"],
  list: ["Liste", "List"],
  timeline: ["Zeitleiste", "Timeline"],
  form: ["Formular", "Form"],
  chart: ["Diagramm", "Chart"],
  feed: ["Feed", "Feed"],
  sprint: ["Sprints", "Sprints"],
  study: ["Lernen", "Study"],
  checklist: ["Checkliste", "Checklist"],
};
// i18n-table: 1 – [German, English] pairs
export const viewTypeHints: Record<View["type"], [string, string]> = {
  table: ["Zeilen und Spalten", "Rows and columns"],
  board: ["Karten in Spalten, z. B. nach Status", "Cards in columns, e.g. by status"],
  calendar: ["Einträge an ihrem Datum", "Records on their date"],
  gallery: ["Karten mit Bildern", "Cards with pictures"],
  list: ["Kompakte Liste", "Compact list"],
  timeline: ["Balken über die Zeit", "Bars over time"],
  form: ["Fragen, die Einträge anlegen", "Questions that create records"],
  chart: ["Balken, Linien, Torten", "Bars, lines, pies"],
  feed: ["Einträge mit Inhalt untereinander", "Records with their content"],
  sprint: ["Backlog und Sprintplanung", "Backlog and sprint planning"],
  study: ["Karten mit Wiederholung in Abständen lernen", "Learn cards with spaced repetition"],
  checklist: ["Zum Abhaken, z. B. Einkauf oder Packliste", "To tick off, e.g. shopping or packing"],
};
