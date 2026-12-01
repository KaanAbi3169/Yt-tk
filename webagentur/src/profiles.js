'use strict';
// Branchenprofile: was zählt für einen Kunden dieser Branche – und was bewusst NICHT.
// Gewicht 0 = «für diese Branche nicht relevant» (wird im Dashboard offen als nicht bewertet gezeigt).

const W = (o) => ({ mobile_viewport: 20, mobile_overflow: 15, phone_tap: 10, phone_missing: 12, hours_missing: 0, services_missing: 0, menu_missing: 0, menu_pdf_only: 0, action_missing: 0, references_missing: 0, https_missing: 8, address_missing: 0, ...o });

const PROFILES = {
  restaurant: { label: 'Restaurant / Café', action: 'reserve', cta: 'Tisch reservieren', actionWord: 'Reservation',
    weights: W({ phone_tap: 12, phone_missing: 15, hours_missing: 15, menu_missing: 15, menu_pdf_only: 10, action_missing: 15, address_missing: 6 }),
    notRelevant: ['Referenzprojekte', 'Offertformular'] },
  baeckerei: { label: 'Bäckerei / Metzgerei / Lebensmittel', action: null, cta: 'Öffnungszeiten ansehen', actionWord: null,
    weights: W({ phone_tap: 6, phone_missing: 8, hours_missing: 15, menu_missing: 8, services_missing: 6, address_missing: 8 }),
    notRelevant: ['Online-Reservation', 'Referenzprojekte', 'Offertformular'] },
  coiffeur: { label: 'Coiffeur / Kosmetik', action: 'book', cta: 'Termin anfragen', actionWord: 'Terminanfrage',
    weights: W({ hours_missing: 12, services_missing: 10, action_missing: 14 }), notRelevant: ['Referenzprojekte', 'Speisekarte'] },
  handwerk: { label: 'Handwerk / Gewerbe', action: 'quote', cta: 'Offerte anfragen', actionWord: 'Offertanfrage',
    weights: W({ phone_tap: 10, phone_missing: 12, hours_missing: 4, services_missing: 15, references_missing: 8, action_missing: 15, address_missing: 4 }),
    notRelevant: ['Online-Reservation', 'Speisekarte', 'Terminbuchung'] },
  gesundheit: { label: 'Praxis / Gesundheit', action: 'book', cta: 'Termin vereinbaren', actionWord: 'Terminanfrage',
    weights: W({ phone_tap: 12, phone_missing: 15, hours_missing: 15, services_missing: 8, action_missing: 12, https_missing: 10, address_missing: 6 }),
    notRelevant: ['Referenzprojekte', 'Speisekarte'] },
  laden: { label: 'Laden / Detailhandel', action: null, cta: 'Öffnungszeiten & Standort', actionWord: null,
    weights: W({ phone_tap: 6, phone_missing: 8, hours_missing: 15, services_missing: 10, address_missing: 8 }),
    notRelevant: ['Online-Reservation', 'Offertformular', 'Referenzprojekte'] },
  auto: { label: 'Garage / Autogewerbe', action: 'quote', cta: 'Termin oder Offerte anfragen', actionWord: 'Termin-/Offertanfrage',
    weights: W({ hours_missing: 10, services_missing: 12, action_missing: 10, address_missing: 4 }), notRelevant: ['Speisekarte', 'Online-Reservation'] },
  hotel: { label: 'Hotel / Unterkunft', action: 'book', cta: 'Zimmer anfragen', actionWord: 'Buchungsanfrage',
    weights: W({ phone_tap: 6, phone_missing: 8, services_missing: 6, action_missing: 15, https_missing: 10, address_missing: 6 }), notRelevant: ['Referenzprojekte', 'Offertformular'] },
  dienstleistung: { label: 'Dienstleistung', action: 'contact', cta: 'Kontakt aufnehmen', actionWord: 'Kontaktanfrage',
    weights: W({ hours_missing: 6, services_missing: 12, action_missing: 10 }), notRelevant: ['Speisekarte', 'Online-Reservation'] },
};

const INDUSTRY_LABELS = Object.fromEntries(Object.entries(PROFILES).map(([k, v]) => [k, v.label]));
const profileOf = (industry) => PROFILES[industry] || PROFILES.dienstleistung;

// Wie sich Befunde in Sprache für Dashboard, Verbesserungsvorschlag und Mail übersetzen.
const FINDING_TEXT = {
  mobile_viewport: { proposal: 'In meinem Entwurf passt sich alles dem Handybildschirm an – Leistungen, Telefonnummer und Kontakt sind auf Anhieb lesbar.', label: 'Nicht für Handybildschirme angepasst', improve: 'Responsive Gestaltung: Text, Schaltflächen und Navigation passen sich dem Handybildschirm an.',
    mail: 'Beim Öffnen Ihrer Website auf dem Handy wird die Seite wie am Computer verkleinert dargestellt – sie passt sich dem kleinen Bildschirm nicht an', benefit: 'Auf dem Handy wären Leistungen und Kontakt auf Anhieb lesbar' },
  mobile_overflow: { proposal: 'In meinem Entwurf passt sich alles dem Handybildschirm an – Leistungen, Telefonnummer und Kontakt sind auf Anhieb lesbar.', label: 'Auf dem Handy muss seitlich gescrollt werden', improve: 'Layout auf schmale Bildschirme (ab 360 px) ausrichten.',
    mail: 'Auf einem Handybildschirm muss man bei Ihrer Website seitlich scrollen', benefit: 'Auf dem Handy wären Leistungen und Kontakt auf Anhieb lesbar' },
  phone_tap: { proposal: 'In meinem Entwurf ist die Telefonnummer ein Knopf, der auf dem Handy direkt den Anruf startet.', label: 'Telefonnummer nicht antippbar', improve: 'Telefonnummer als Anruf-Schaltfläche, auf dem Handy dauerhaft sichtbar.',
    mail: 'Ihre Telefonnummer steht zwar auf der Seite, lässt sich auf dem Handy aber nicht direkt antippen', benefit: 'Kunden könnten mit einem Tipp anrufen' },
  phone_missing: { proposal: 'In meinem Entwurf ist die Telefonnummer gut sichtbar und lässt sich auf dem Handy direkt antippen.', label: 'Keine Telefonnummer gefunden', improve: 'Telefonnummer gut sichtbar mit Anruf-Schaltfläche.',
    mail: 'Auf Ihrer Website habe ich keine Telefonnummer gefunden', benefit: 'Kunden fänden Sie sofort' },
  hours_missing: { proposal: 'In meinem Entwurf stehen die Öffnungszeiten in einem eigenen, gut lesbaren Block.', label: 'Keine Öffnungs-/Sprechzeiten gefunden', improve: 'Öffnungszeiten als eigener, gut lesbarer Block mit Hinweis «heute geöffnet».',
    mail: 'Öffnungszeiten habe ich auf Ihrer Website nicht gefunden', benefit: 'Gäste und Kunden sähen sofort, wann Sie erreichbar sind' },
  menu_missing: { proposal: 'In meinem Entwurf ist die Speisekarte eine normale, auf dem Handy gut lesbare Seite.', label: 'Keine Speisekarte/Angebotsübersicht gefunden', improve: 'Speisekarte als gut lesbare Webseite (nicht nur als Datei) mit Preisen.',
    mail: 'Eine Speisekarte habe ich auf Ihrer Website nicht gefunden', benefit: 'Gäste könnten vorab sehen, was Sie anbieten' },
  menu_pdf_only: { proposal: 'In meinem Entwurf ist die Speisekarte eine normale, auf dem Handy gut lesbare Seite.', label: 'Speisekarte nur als PDF', improve: 'Speisekarte als gut lesbare Webseite, PDF nur zusätzlich.',
    mail: 'Ihre Speisekarte ist nur als PDF-Datei verlinkt', benefit: 'Eine Speisekarte als normale Seite wäre auf dem Handy direkt lesbar' },
  action_missing: { label: null, improve: null, mail: null, benefit: null }, // je Branche, siehe actionText
  services_missing: { proposal: 'In meinem Entwurf sind Ihre Leistungen übersichtlich auf einen Blick dargestellt.', label: 'Keine klare Leistungsübersicht gefunden', improve: 'Leistungen übersichtlich in Kacheln mit kurzer Beschreibung.',
    mail: 'Eine klare Übersicht Ihrer Leistungen habe ich auf der Website nicht gefunden', benefit: 'Interessenten verstünden auf einen Blick, was Sie anbieten' },
  references_missing: { proposal: 'In meinem Entwurf gibt es einen Bereich für Referenzen – Bilder und Angaben dazu bräuchte ich von Ihnen.', label: 'Keine Referenzen/Arbeitsbeispiele gefunden', improve: 'Referenzbereich mit Bild, Ort und Jahr pro Projekt (Inhalte von Ihnen).',
    mail: 'Referenzen oder Arbeitsbeispiele habe ich auf der Website nicht gefunden', benefit: 'Neue Kunden sähen Ihre Arbeit, bevor sie anfragen' },
  https_missing: { proposal: 'Zu meinem Entwurf gehört die verschlüsselte Auslieferung (https), damit die Browser-Warnung entfällt.', label: 'Seite nur unverschlüsselt (http)', improve: 'Auslieferung über https.',
    mail: 'Ihre Website wird nur unverschlüsselt (http) ausgeliefert, Browser zeigen dazu «Nicht sicher» an', benefit: 'Besucher sähen keine Warnung mehr' },
  address_missing: { proposal: 'In meinem Entwurf stehen Adresse und Routenlink gut sichtbar.', label: 'Adresse/Anfahrt nicht gefunden', improve: 'Adresse mit Kartenlink und Anfahrt.',
    mail: 'Ihre Adresse habe ich auf der Website nicht gefunden', benefit: 'Kunden fänden den Weg zu Ihnen' },
  no_website: { proposal: 'Mein Entwurf zeigt, wie ein erster Auftritt mit Ihren wichtigsten Angaben aussehen könnte.', label: 'Keine eigene Website (geprüft)', improve: 'Erster Webauftritt mit den wichtigsten Angaben.',
    mail: 'Ich habe keine eigene Website von Ihnen gefunden', benefit: 'Kunden, die online nach Ihnen suchen, fänden Ihre Angaben an einem Ort' },
};

const ACTION_TEXT = {
  reserve: { proposal: 'In meinem Entwurf können Gäste direkt eine Reservation anfragen.', label: 'Keine Online-Reservation gefunden', improve: 'Reservationsanfrage mit Datum, Uhrzeit und Personenzahl.', mail: 'Eine Möglichkeit, online einen Tisch anzufragen, habe ich nicht gefunden', benefit: 'Gäste könnten rund um die Uhr einen Tisch anfragen' },
  book: { proposal: 'In meinem Entwurf können Kundinnen und Kunden direkt einen Termin anfragen.', label: 'Keine Terminanfrage über die Website gefunden', improve: 'Terminanfrage-Formular.', mail: 'Eine Terminanfrage über die Website habe ich nicht gefunden', benefit: 'Kunden könnten rund um die Uhr einen Termin anfragen' },
  quote: { proposal: 'In meinem Entwurf gibt es ein einfaches Offertformular – Anfragen kommen strukturiert bei Ihnen an.', label: 'Kein Offert-/Anfrageformular gefunden', improve: 'Einfaches Offertformular (Name, Anliegen, Rückruf).', mail: 'Ein einfaches Offertformular habe ich nicht gefunden', benefit: 'Anfragen kämen strukturiert bei Ihnen an' },
  contact: { proposal: 'In meinem Entwurf gibt es ein einfaches Kontaktformular.', label: 'Kein Kontaktformular gefunden', improve: 'Einfaches Kontaktformular.', mail: 'Ein Kontaktformular habe ich nicht gefunden', benefit: 'Anfragen kämen strukturiert bei Ihnen an' },
};
function textFor(findingId, industry) {
  if (findingId === 'action_missing') return ACTION_TEXT[profileOf(industry).action] || null;
  return FINDING_TEXT[findingId] || null;
}

module.exports = { PROFILES, INDUSTRY_LABELS, profileOf, textFor, FINDING_TEXT };
