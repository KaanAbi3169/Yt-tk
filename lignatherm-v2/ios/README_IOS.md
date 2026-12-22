# Lignatherm Werk – iOS-Auslieferung (Capacitor)

## Ehrlicher Status (bitte zuerst lesen)

- **Nicht getestet:** Ein iOS-/Xcode-Build war in der Entwicklungsumgebung (Linux, kein Xcode, kein macOS) **nicht möglich**. Alles in den Abschnitten Xcode, Signing, TestFlight und App Store ist aus Dokumentationswissen geschrieben und **nicht** auf einem echten Gerät oder in App Store Connect ausprobiert. Menüpunkte und Mindestanforderungen von Apple ändern sich – im Zweifel gilt die aktuelle Apple-Doku.
- **Getestet (Linux, Chromium via Playwright):** die PWA-Schicht, also `pwa/dist/` (Manifest, Icons, Service Worker, Offline-Start). Das ist genau das Verzeichnis, das Capacitor als `webDir` einbindet. Test: `NODE_PATH=$(npm root -g) node pwa/test_pwa.js`.
- **Nur geprüft, nicht ausgeführt:** `capacitor.config.json` nutzt ausschließlich Schlüssel, die in `@capacitor/cli@9.2.0` (`dist/declarations.d.ts`) existieren. `npx cap add ios` ließ sich hier **nicht** ausführen, weil die Capacitor-CLI 9.2.0 Node ≥ 24 verlangt und die Umgebung Node 22 hat. Safari/WKWebView-Verhalten (WebGL-Leistung, Touch, Safe-Area) ist ungetestet.
- Capacitor-Version 9.2.0 war am Erstellungstag (2026-12-22) die aktuelle Version laut `npm view`. Die Versionen sind in `package.json` fest gepinnt (ohne `^`).

## Voraussetzungen (Mac)

- macOS mit aktuellem Xcode (die Mindestversion nennt die Capacitor-Doku zu 9.x; Apple verlangt für Uploads ein aktuelles SDK, siehe Apple „Upcoming Requirements“)
- Node.js ≥ 24 (Anforderung der Capacitor-CLI 9.2.0)
- Apple-Developer-Programm-Mitgliedschaft (99 USD/Jahr) – für TestFlight und App Store zwingend
- Je nach Capacitor-Vorlage CocoaPods oder Swift Package Manager; die Ausgabe von `cap add ios` sagt, was fehlt

## 1. Web-Build und iOS-Projekt erzeugen

```bash
cd lignatherm-v2
node build.js                # erzeugt index.html aus src/
node pwa/build_pwa.js        # erzeugt pwa/dist/ (Capacitor-webDir)
cd ios
npm ci                       # braucht package-lock.json; beim allerersten Mal: npm install
npx cap add ios              # legt ios/App/ (Xcode-Projekt) an
npx cap sync ios             # kopiert pwa/dist in das Xcode-Projekt
npx cap open ios             # öffnet Xcode
```

Bei jeder Spieländerung: `npm run cap:sync` (baut Web neu und synchronisiert).
`ios/App/` wird beim ersten Mal erzeugt und sollte danach eingecheckt werden (ohne `Pods/`, siehe `.gitignore`). Die `package-lock.json` bitte nach dem ersten `npm install` ebenfalls einchecken.

Der Service Worker registriert sich nur unter `http(s):`; in der Capacitor-App (Scheme `capacitor://`) ist er inaktiv – die Dateien liegen ohnehin lokal im App-Bundle, die App ist also von Haus aus offlinefähig.

## 2. In Xcode einstellen

1. Target **App** → *Signing & Capabilities*: *Automatically manage signing* aktivieren, **Team** wählen.
2. **Bundle Identifier**: Standard in dieser Konfiguration ist `de.lignatherm.werk`. Er muss weltweit eindeutig und im Developer-Konto registrierbar sein; ggf. ändern (dann auch `appId` in `capacitor.config.json` anpassen und erneut `cap sync`).
3. *General*: Display Name „Lignatherm Werk“, Version `1.0.0`, Build `1` (Build bei jedem Upload erhöhen). *Deployment Target* so wählen, wie die Capacitor-Vorlage vorgibt.
4. *Supported Orientations*: nach Wunsch (das Spiel ist in Hoch- und Querformat nutzbar, `orientation: any` im Manifest).
5. **App-Icon**: `pwa/icons/icon-1024.png` (1024×1024, RGB, ohne Transparenz) in den App-Icon-Satz von `Assets.xcassets` ziehen (in aktuellen Xcode-Versionen genügt ein einzelnes 1024er-Bild; die Dateinamen in `Contents.json` der Vorlage prüfen).
6. **Splash/Launch Screen**: Die Vorlage bringt einen Launch Screen mit. Hintergrundfarbe auf `#1f2a37` setzen; optional `pwa/icons/splash-*.png` als Launch-Image verwenden.
7. **Export-Compliance**: In `Info.plist` den Schlüssel `ITSAppUsesNonExemptEncryption` = `NO` setzen (die App nutzt keine eigene Verschlüsselung; HTTPS-Standardverschlüsselung des Systems fällt darunter – im Zweifel Apples Export-Compliance-Fragen lesen). Das erspart die Rückfrage bei jedem Upload.
8. **Privacy Manifest** (`PrivacyInfo.xcprivacy`): Apple verlangt es für Apps mit „Required Reason APIs“. Prüfe, ob die Capacitor-Vorlage eines mitbringt und ob beim Upload Warnungen erscheinen; die App selbst nutzt nur `localStorage` im WebView und kein Tracking.
9. Auf einem **echten iPhone** testen (Run-Ziel: Gerät), nicht nur im Simulator: WebGL-Leistung, Touch-Steuerung, Safe-Area (Notch), Wechsel in den Hintergrund, Speicherstand nach App-Neustart.

## 3. TestFlight

1. App Store Connect → *Apps* → **+** → *Neue App*: Plattform iOS, Name, Primärsprache Deutsch, Bundle-ID (muss zuvor unter *Certificates, Identifiers & Profiles* existieren bzw. wird bei automatischem Signing von Xcode angelegt), SKU frei wählbar.
2. In Xcode: Zielgerät *Any iOS Device (arm64)* → *Product → Archive*.
3. Im Organizer: *Distribute App* → *App Store Connect* → *Upload*.
4. In App Store Connect → *TestFlight*: Nach der Verarbeitung (Minuten bis Stunden) Build auswählen, Export-Compliance beantworten (entfällt bei Schritt 2.7).
5. Interne Tester (bis zu 100, Mitglieder des Teams) sofort; externe Tester erst nach einer Beta-Prüfung durch Apple.

## 4. App-Store-Einreichung

In App Store Connect → App → *Version 1.0*:

- **Metadaten:** Name, Untertitel, Beschreibung, Schlüsselwörter, Support-URL (Pflicht), Marketing-URL (optional), Copyright, Kategorie (Vorschlag: Spiele → Simulation).
- **Datenschutzrichtlinie-URL:** Pflicht. Eine einfache Seite genügt: „Lignatherm Werk erhebt, überträgt und teilt keine personenbezogenen Daten. Spielstände werden ausschließlich lokal auf dem Gerät gespeichert.“ Diese Seite muss **du** hosten – sie liegt nicht in diesem Repo.
- **App-Datenschutz (Nutzungsdaten-Fragebogen):** Antwort *„Daten werden nicht erfasst“* (Data Not Collected). Begründung, aus dem Code geprüft: Das Spiel enthält keine Netzwerkaufrufe, keine Analytics, keine Werbung, keine Konten; Speicherung nur über `localStorage` (Spielstand, Grafikqualität). Falls später SDKs (Analytics, Ads, Cloud-Save) hinzukommen, muss diese Angabe geändert werden.
- **Altersfreigabe:** Im Fragebogen alle Inhaltsfragen mit „Keine“ beantworten (keine Gewalt, kein Glücksspiel – wichtig: das Spiel enthält nach bisherigem Wissen keine Echtgeld-Mechaniken oder Lootboxen; vor Einreichung prüfen –, keine nutzergenerierten Inhalte, keine Webzugänge). Zu erwarten ist die niedrigste Stufe (4+); das Ergebnis berechnet App Store Connect. Apple hat die Altersstufen zuletzt überarbeitet – die Fragen im Formular gelten.
- **Screenshots (Größen, Stand meines Wissens – im Upload-Dialog prüfen):**
  - iPhone 6,9″: 1320×2868 oder 1290×2796 px (Hochformat) – für aktuelle Einreichungen die wichtigste Größe
  - iPhone 6,5″: 1284×2778 oder 1242×2688 px (falls verlangt)
  - iPad 13″ (nur falls die App iPad unterstützt, was die Capacitor-Vorlage standardmäßig tut): 2064×2752 oder 2048×2732 px
  - 1–10 Screenshots je Größe, PNG oder JPEG, ohne Transparenz. Kleinere Größen skaliert App Store Connect meist automatisch aus der größten.
  - Erzeugen: im Simulator (⌘S) oder per Playwright mit passendem Viewport/Device-Scale-Factor; diese Screenshots liegen noch **nicht** im Repo.
- **App-Review-Hinweise:** Keine Anmeldung nötig. Kurze Spielanleitung in die Review-Notizen.
- **Risiko Richtlinie 4.2 („Mindestfunktionalität“):** Reine Webseiten-Hüllen werden abgelehnt. Hier ist es ein vollständiges, offline laufendes 3D-Spiel mit lokalem Spielstand; das in den Review-Notizen betonen.
- Build auswählen → *Zur Prüfung einreichen*.

## Dateien

| Datei | Zweck |
|---|---|
| `package.json` | gepinnte Capacitor-Versionen (9.2.0), Skripte |
| `capacitor.config.json` | appId `de.lignatherm.werk`, `webDir: ../pwa/dist`, Hintergrund `#1f2a37` |
| `../pwa/build_pwa.js` | erzeugt `pwa/dist/` aus `index.html` |
| `../pwa/icons/` | App-Icon (1024 ohne Alpha), Touch-Icons, Maskable, Splash-Bilder |

## Offene Punkte

- iOS-Projekt (`ios/App/`) existiert noch nicht – wird erst auf dem Mac mit `npx cap add ios` erzeugt.
- Bundle-ID, Support-URL, Datenschutz-URL, Screenshots, Beschreibung sind Platzhalter bzw. fehlen.
- Leistung auf echten iPhones (WebGL, ~3,4 MB Einzeldatei) ungetestet.
