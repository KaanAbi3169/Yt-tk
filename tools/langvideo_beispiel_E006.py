import json
B=[]
def b(part, text, scenes, chapter=None):
    d={"text":text,"scenes":scenes,"part":part}
    if chapter: d["chapter"]=chapter
    B.append(d)
H=lambda t,e,h:{"type":"hook","text":t,"emoji":e,"hl":h}
K=lambda n,t:{"type":"kapitel","nr":str(n),"title":t}
Z=lambda v,t,u,l,dec=0:{"type":"zahl","value":v,"text":t,"unit":u,"label":l,"static":True,**({"decimals":dec} if dec else {})}
KA=lambda t,i:{"type":"karten","title":t,"items":i}
BA=lambda t,items:{"type":"balken","title":t,"items":[{"name":n,"value":v,"text":x} for n,v,x in items]}
VS=lambda t,a,bb,w:{"type":"vs","title":t,"a":{"name":a[0],"value":a[1],"text":a[2]},"b":{"name":bb[0],"value":bb[1],"text":bb[2]},"win":w}
ZI=lambda t,h:{"type":"zitat","text":t,"hl":h}
ZE=lambda t,ev,f:{"type":"zeit","title":t,"events":[{"year":y,"text":x} for y,x in ev],"focus":f}

# Teil 1
b(1,"Am ersten Januar zweitausendsiebenundzwanzig ändert sich einiges, das dein Geld betrifft: dein Lohn, dein Ticket, deine Sozialabgaben, deine Steuern und deine Energiekosten. In diesem Video gehe ich die wichtigsten Änderungen durch, mit den Zahlen aus den Quellen. Bei jeder Zahl sage ich dazu, ob sie schon beschlossen ist oder nur geplant. Das ist wichtig, denn einiges ist Stand Ende November zweitausendsechsundzwanzig noch ein Entwurf.",
  [H("DAS ÄNDERT SICH 2027","📅","2027"),H("WAS KOSTET DICH DAS?","💶","KOSTET")],"Einleitung")
b(1,"Drei Regeln für dieses Video. Erstens: Beschlossen heißt, dass die Regel feststeht. Geplant heißt, dass sie noch durch Bundestag oder Bundesrat muss und sich ändern kann. Zweitens: Wo mir eine Zahl fehlt, sage ich es und rate nicht. Drittens: Eigene Rechnungen kennzeichne ich als Rechnung. Das hier ist eine Information und keine Steuer- oder Rechtsberatung.",
  [KA("MEINE REGELN",["Beschlossen = steht fest","Geplant = kann sich ändern","Eigene Rechnung = gekennzeichnet"])])
b(1,"Warum ändert sich so viel zum ersten Januar? Viele Grenzen, Freibeträge und Preise werden für ein Kalenderjahr festgelegt. Wenn ein neues Jahr beginnt, gelten dann neue Werte. Deshalb lohnt sich Ende des Jahres ein Blick auf deine Verträge und deine Abrechnungen.",
  [H("NEUES JAHR, NEUE WERTE","🗓","WERTE")])
b(1,"Fangen wir mit dem Lohn an. Der gesetzliche Mindestlohn steigt am ersten Januar zweitausendsiebenundzwanzig auf vierzehn Komma sechs null Euro brutto pro Stunde. Heute sind es dreizehn Komma neun null Euro. Das sind siebzig Cent mehr, ein Plus von rund fünf Prozent.",
  [K(1,"Mindestlohn"),Z(14.6,"14,60","EURO PRO STUNDE","Mindestlohn ab 1.1.2027, brutto (Mindestlohnkommission)",2)],"Mindestlohn")
b(1,"Beschlossen hat das die Mindestlohnkommission im Juni zweitausendfünfundzwanzig. Sie empfahl zwei Schritte: dreizehn Komma neun null Euro zum Jahresbeginn zweitausendsechsundzwanzig und vierzehn Komma sechs null Euro ein Jahr später. Die Bundesregierung hat das per Verordnung umgesetzt. Das ist also beschlossen.",
  [VS("MINDESTLOHN PRO STUNDE",("2026",13.9,"13,90 €"),("2027",14.6,"14,60 €"),"b")])
b(1,"Eine eigene Rechnung dazu: Bei vierzig Stunden pro Woche arbeitest du im Schnitt rund hundertdreiundsiebzig Stunden im Monat. Siebzig Cent mal hundertdreiundsiebzig ergibt rund hundertzwanzig Euro brutto mehr im Monat. Netto ist es weniger, denn davon gehen Steuern und Abgaben ab. Wer nur zwanzig Stunden pro Woche arbeitet, kommt auf rund sechzig Euro brutto mehr.",
  [KA("EIGENE RECHNUNG (BRUTTO)",["40 Std. pro Woche: rund 120 € mehr","20 Std. pro Woche: rund 60 € mehr","Netto weniger"]),Z(120,"120","EURO BRUTTO MEHR PRO MONAT","Eigene Rechnung bei 40 Wochenstunden, kein offizieller Wert")])
b(1,"Laut Deutschem Gewerkschaftsbund erreicht der Mindestlohn damit erstmals sechzig Prozent des mittleren Einkommens. Das ist eine Einordnung des Verbands. Wie es danach weitergeht, ist offen. Über die Höhe ab zweitausendachtundzwanzig entscheidet die Kommission im Sommer zweitausendsiebenundzwanzig. Sie tagt alle zwei Jahre.",
  [Z(60,"60","% DES MITTLEREN EINKOMMENS","laut DGB erstmals erreicht"),H("2028: NOCH OFFEN","❓","OFFEN")])
b(1,"Zur Einordnung: Der Mindestlohn ist eine Untergrenze pro Stunde. Viele Beschäftigte verdienen mehr und merken die Änderung nicht direkt. Für alle, die nahe an dieser Grenze arbeiten, ist die Anpassung dagegen spürbar. Wie viele Menschen genau betroffen sind, habe ich in meinen Quellen für zweitausendsiebenundzwanzig nicht gefunden.",
  [KA("MINDESTLOHN: WER MERKT ES?",["Untergrenze pro Stunde","Viele verdienen mehr","Zahl der Betroffenen 2027: n/a"])])
b(1,"Weiter zum Deutschlandticket. Es kostet ab dem ersten Januar zweitausendsiebenundzwanzig sechsundsechzig Komma acht null Euro im Monat statt dreiundsechzig Euro. Das sind drei Komma acht null Euro mehr. Der Koordinierungsrat hat das Ende September zweitausendsechsundzwanzig entschieden, auch das ist beschlossen.",
  [K(2,"Deutschlandticket"),VS("DEUTSCHLANDTICKET PRO MONAT",("heute",63,"63,00 €"),("ab 2027",66.8,"66,80 €"),"b")],"Deutschlandticket")
b(1,"Neu ist, wie der Preis entsteht. Bisher haben die Verkehrsminister ihn politisch ausgehandelt. Ab zweitausendsiebenundzwanzig wird er zum ersten Mal nach einer Formel berechnet. Diese Formel wurde im März zweitausendsechsundzwanzig in Lindau festgelegt. Der Preis wird also gerechnet und nicht mehr verhandelt.",
  [H("PREIS PER FORMEL","🧮","FORMEL"),KA("SO ENTSTEHT DER PREIS",["Bisher: politisch verhandelt","Ab 2027: nach Formel berechnet","Formel: März 2026 in Lindau"])])
b(1,"Für Sonderformen nennen die Quellen diese Preise: Das Jobticket kostet dreiundsechzig Komma vier sechs Euro, das Semesterticket vierzig Komma null acht Euro im Monat. Ab zweitausendachtundzwanzig soll ein Dämpfungsfaktor dazukommen. Nach den Berichten könnte die nächste Erhöhung schon im Januar zweitausendachtundzwanzig kommen. Das ist eine Prognose.",
  [KA("ANDERE TICKETS AB 2027",["Jobticket: 63,46 € pro Monat","Semesterticket: 40,08 € pro Monat"]),H("PROGNOSE: JAN. 2028?","⚠","PROGNOSE")])
b(1,"Eine Rechnung dazu: Dreiundsechzig Euro mal zwölf Monate sind siebenhundertsechsundfünfzig Euro im Jahr. Sechsundsechzig Komma acht null mal zwölf sind achthunderteins Komma sechs null Euro. Der Unterschied beträgt fünfundvierzig Komma sechs null Euro pro Jahr. Das ist meine Rechnung und kein offizieller Wert.",
  [BA("DEUTSCHLANDTICKET PRO JAHR (EURO)",[("2026",756,"756,00"),("2027",801.6,"801,60")]),Z(45.6,"45,60","EURO MEHR PRO JAHR","Eigene Rechnung: 12 mal 3,80 €",2)])

# Teil 2
b(2,"Jetzt zu den Sozialabgaben. Jedes Jahr werden die sogenannten Rechengrößen angepasst. Wichtig ist die Beitragsbemessungsgrenze: Nur bis zu diesem Einkommen zahlst du Beiträge. Wer mehr verdient, zahlt auf den Rest keine zusätzlichen Beiträge. Nach den Quellen hat das Kabinett die Werte für zweitausendsiebenundzwanzig beschlossen. Die Zustimmung des Bundesrats konnte ich nicht belegen.",
  [K(3,"Sozialabgaben"),KA("BEITRAGSBEMESSUNGSGRENZE",["Bis hierhin zahlst du Beiträge","Darüber: keine zusätzlichen Beiträge","Kabinett beschlossen, Bundesrat n/a"])],"Sozialabgaben")
b(2,"In der gesetzlichen Krankenversicherung steigt die Grenze auf sechstausenddreihundertfünfundsiebzig Euro im Monat. Das sind sechsundsiebzigtausendfünfhundert Euro im Jahr. Bisher waren es fünftausendachthundertzwölf Komma fünf null Euro im Monat, also neunundsechzigtausendsiebenhundertfünfzig Euro im Jahr.",
  [VS("KRANKENVERSICHERUNG, GRENZE PRO MONAT",("2026",5812.5,"5.812,50 €"),("2027",6375,"6.375 €"),"b")])
b(2,"In der Rentenversicherung liegt die Grenze bei achttausendachthundertfünfzig Euro im Monat, das sind hundertsechstausendzweihundert Euro im Jahr. Die Versicherungspflichtgrenze, ab der man in die private Krankenversicherung wechseln darf, steigt auf siebentausendzwölf Komma fünf null Euro im Monat, das sind vierundachtzigtausendeinhundertfünfzig Euro im Jahr.",
  [BA("GRENZEN 2027 PRO MONAT (EURO)",[("Rentenversicherung",8850,"8.850"),("Pflichtgrenze KV",7012.5,"7.012,50"),("Krankenversicherung",6375,"6.375")])])
b(2,"So funktioniert das bei der Krankenversicherung: Der Beitrag besteht aus einem allgemeinen Satz und dem Zusatzbeitrag deiner Kasse. Beide werden vom Einkommen bis zur Beitragsbemessungsgrenze berechnet. Die genaue Aufteilung zwischen Arbeitgeber und Beschäftigten habe ich in meinen Quellen nicht gefunden, deshalb nenne ich dazu keine Zahl.",
  [KA("KRANKENVERSICHERUNG",["Allgemeiner Beitragssatz","Plus Zusatzbeitrag deiner Kasse","Berechnet bis zur Grenze"])])
b(2,"Ein Beispiel zur Einordnung: Wer fünftausend Euro im Monat verdient, liegt unter allen Grenzen und merkt die Änderung nicht direkt. Wer achttausend Euro verdient, zahlt in der Krankenversicherung nur bis sechstausenddreihundertfünfundsiebzig Euro Beiträge, in der Rentenversicherung dagegen noch auf den vollen Betrag. Für gut verdienende Beschäftigte wird es dadurch teurer.",
  [KA("BEISPIEL",["5.000 € im Monat: unter allen Grenzen","8.000 € im Monat: KV nur bis 6.375 €","8.000 € im Monat: RV voll, Grenze 8.850 €"])])
b(2,"Dazu kommt der Zusatzbeitrag der Krankenkassen. Der Schätzerkreis rechnet für zweitausendsiebenundzwanzig mit einem durchschnittlichen Zusatzbeitrag von zwei Komma neun Prozent. Das ist derselbe Wert wie in diesem Jahr. Veröffentlicht wurde die Prognose Mitte Oktober.",
  [K(4,"Zusatzbeitrag"),Z(2.9,"2,9","% DURCHSCHNITT 2027","Prognose des Schätzerkreises, Oktober 2026 (AOK)",1)],"Zusatzbeitrag")
b(2,"Aber Vorsicht: Das ist ein Durchschnitt. Jede Krankenkasse legt ihren eigenen Satz fest. Der GKV-Spitzenverband weist darauf hin, dass viele Kassen ihre vorgeschriebenen Rücklagen auffüllen müssen. Das bildet die Prognose nicht ab. Darum können einzelne Kassen trotz stabilem Durchschnitt erhöhen.",
  [H("DURCHSCHNITT ≠ DEINE KASSE","⚠","KASSE"),KA("WARUM KASSEN ERHÖHEN KÖNNEN",["Jede Kasse legt ihren Satz selbst fest","Rücklagen müssen aufgefüllt werden","Prognose bildet das nicht ab"])])
b(2,"Die Prognose geht von Ausgaben von rund dreihundertachtundsiebzig Milliarden Euro aus und von Einnahmen von rund dreihundertzwanzig Komma sieben Milliarden Euro. Die Verbraucherzentrale nennt die zwei Komma neun Prozent laut einem Bericht Augenwischerei. Ob sie recht hat, zeigen erst die Sätze deiner eigenen Kasse.",
  [BA("GKV 2027, PROGNOSE (MRD. EURO)",[("Ausgaben",378,"378"),("Einnahmen",320.7,"320,7")])])
b(2,"Jetzt die Steuern. Hier ist wichtig: Die Einkommensteuerreform für zweitausendsiebenundzwanzig ist nach den Quellen noch nicht endgültig beschlossen. Das Kabinett hat sie auf den Weg gebracht, Bundestag und Bundesrat müssen zustimmen, und Details können sich ändern. Alle folgenden Zahlen sind deshalb geplant.",
  [K(5,"Steuern"),H("NOCH NICHT BESCHLOSSEN","⚠","BESCHLOSSEN")],"Steuern")
b(2,"Das Kindergeld soll von zweihundertneunundfünfzig Euro auf zweihundertsiebenundsechzig Euro pro Kind und Monat steigen. Für zweitausendachtundzwanzig sind zweihundertzweiundsiebzig Euro vorgesehen. Wer schon Kindergeld bekommt, soll den höheren Betrag automatisch erhalten, ohne neuen Antrag.",
  [ZE("KINDERGELD PRO KIND UND MONAT (GEPLANT)",[("2026","259 €"),("2027","267 €"),("2028","272 €")],1)])
b(2,"Der Grundfreibetrag soll von zwölftausenddreihundertachtundvierzig Euro auf zwölftausendfünfhundertvierundsechzig Euro steigen, das sind zweihundertsechzehn Euro mehr. Für zweitausendachtundzwanzig sind zwölftausendneunhundert Euro geplant. Der Arbeitnehmer-Pauschbetrag soll auf eintausendvierhundertdreißig Euro steigen.",
  [VS("GRUNDFREIBETRAG (GEPLANT)",("heute","12.348",  "12.348 €"),("2027","12.564","12.564 €"),"b"),Z(1430,"1.430","EURO PAUSCHBETRAG","Arbeitnehmer-Pauschbetrag, geplant")])
b(2,"Der Kinderfreibetrag soll auf siebentausendeinhundertachtundzwanzig Euro pro Kind steigen. Zusammen mit dem unveränderten Betreuungsfreibetrag von zweitausendneunhundertachtundzwanzig Euro sind das zehntausendsechsundfünfzig Euro. Das ist ebenfalls geplant.",
  [KA("KINDERFREIBETRAG 2027 (GEPLANT)",["Kinderfreibetrag: 7.128 €","Betreuungsfreibetrag: 2.928 €","Zusammen: 10.056 €"])])
b(2,"Wichtig zur Einordnung: Ein höherer Grundfreibetrag heißt nicht, dass jeder zweihundertsechzehn Euro weniger Steuern zahlt. Die echte Ersparnis hängt von deinem Einkommen und deinen Abzügen ab. Kindergeld und Kinderfreibetrag werden außerdem nicht addiert, das Finanzamt wendet das Günstigere an.",
  [ZI("216 € mehr Freibetrag sind nicht 216 € weniger Steuern.","216")])

# Teil 3
for v in []: pass
b(3,"Zum Schluss die Energie. Beim CO2-Preis für Benzin, Diesel, Heizöl und Erdgas will die Bundesregierung den Preiskorridor von fünfundfünfzig bis fünfundsechzig Euro pro Tonne auch zweitausendsiebenundzwanzig beibehalten. Das ist ein Gesetzentwurf. Ob er inzwischen verabschiedet ist, konnte ich nicht prüfen.",
  [K(6,"Energie"),Z(60,"55–65","EURO PRO TONNE CO2","Preiskorridor 2027, Gesetzentwurf (Bundestag)")],"Energie")
b(3,"Der Grund: Der neue europäische Emissionshandel für Gebäude und Verkehr, ETS zwei, wurde um ein Jahr auf zweitausendachtundzwanzig verschoben. Ohne die Änderung hätte sich der Preis im Jahr zweitausendsiebenundzwanzig nach dem schwankenden Marktpreis gerichtet.",
  [ZE("EMISSIONSHANDEL",[("2026","Korridor 55 bis 65 €"),("2027","Korridor bleibt (Entwurf)"),("2028","EU-ETS 2 startet")],1)])
b(3,"Beim Strom plant der Bund für zweitausendsiebenundzwanzig rund fünf Komma fünf Milliarden Euro, um die Übertragungsnetzkosten zu senken. Das ist eine Milliarde weniger als im laufenden Jahr. Die Quellen erwarten deshalb, dass die Strompreise für Haushalte um rund ein Prozent steigen.",
  [Z(5.5,"5,5","MRD. EURO ZUSCHUSS 2027","Bund, Netzkosten (eine Milliarde weniger als 2026)",1)])
b(3,"Die Stromsteuer bleibt für Haushalte bei zwei Komma null fünf Cent pro Kilowattstunde. Eine Senkung für alle ist nicht geplant. Der Verbraucherzentrale Bundesverband fordert sie trotzdem. Nach seiner Rechnung würde eine Senkung zusammen mit dem Wegfall der Umlagen einen typischen Haushalt um rund einhunderteinundsiebzig Euro im Jahr entlasten. Das ist eine Forderung und keine Regel.",
  [Z(2.05,"2,05","CENT PRO KWH STROMSTEUER","Haushalte, unverändert",2),H("FORDERUNG, KEINE REGEL","📣","FORDERUNG")])
b(3,"Konkrete Zahlen zu den Netzentgelten für zweitausendsiebenundzwanzig habe ich in meinen Quellen nicht gefunden. Wie viel mehr oder weniger du zahlst, steht auf der Mitteilung deines Stromanbieters. Achte im Dezember auf Briefe zu Preisänderungen.",
  [KA("STROM: WAS FEHLT MIR",["Netzentgelte 2027: n/a","Dein Preis: Mitteilung des Anbieters","Achte auf Briefe zu Preisänderungen"])])
b(3,"Und die Rente? Die Renten sind im Juli zweitausendsechsundzwanzig um vier Komma zwei vier Prozent gestiegen, der Rentenwert von vierzig Komma sieben neun auf zweiundvierzig Komma fünf zwei Euro. Wie stark sie im Juli zweitausendsiebenundzwanzig steigen, steht heute noch nicht fest.",
  [K(7,"Rente"),Z(4.24,"4,24","% PLUS IM JULI 2026","Rentenanpassung (Deutsche Rentenversicherung)",2)],"Rente")
b(3,"Die wichtigsten Termine auf einen Blick: Der erste Januar zweitausendsiebenundzwanzig bringt neue Mindestlohn- und Ticketpreise. Im Frühjahr steht die nächste Rentenanpassung an, sie gilt wie jedes Jahr ab dem ersten Juli. Im Sommer entscheidet die Mindestlohnkommission über zweitausendachtundzwanzig. Und das Deutschlandticket kann nach den Berichten im Januar zweitausendachtundzwanzig wieder teurer werden.",
  [ZE("DIE WICHTIGSTEN TERMINE",[("1.1.2027","Mindestlohn 14,60 € und Ticket 66,80 €"),("Frühjahr 2027","Rentenanpassung wird bekannt"),("1.7.2027","Rentenanpassung gilt"),("Sommer 2027","Mindestlohn für 2028"),("1.1.2028","Ticket: Erhöhung möglich")],0)])
b(3,"Fassen wir zusammen, was schon feststeht. Der Mindestlohn steigt auf vierzehn Komma sechs null Euro. Das Deutschlandticket kostet sechsundsechzig Komma acht null Euro. Die Rechengrößen der Sozialversicherung steigen, nach den Quellen vom Kabinett beschlossen. Geplant, aber nicht endgültig, sind die Steuerreform, der CO2-Preiskorridor und der Strom-Zuschuss.",
  [K(8,"Zusammenfassung"),KA("STAND ENDE NOVEMBER 2026",["Beschlossen: Mindestlohn, Deutschlandticket","Beschlossen laut Quellen: Rechengrößen","Geplant: Steuerreform, CO2-Korridor, Strom-Zuschuss"])],"Zusammenfassung")
b(3,"Kurze Frage zwischendurch: Wie hoch ist der Mindestlohn ab Januar? Vierzehn Komma sechs null Euro. Und das Deutschlandticket? Sechsundsechzig Komma acht null Euro. Das steht fest. Bei allem anderen kommt es darauf an, ob Bundestag und Bundesrat noch zustimmen müssen.",
  [{"type":"frage","text":"MINDESTLOHN AB JANUAR?","options":["13,90 €","14,60 €","15,00 €"]}])
b(3,"Drei Dinge kannst du jetzt tun. Prüfe auf deinem Gehaltszettel, ob dein Arbeitgeber den neuen Mindestlohn berücksichtigt, falls er für dich gilt. Schau bei deiner Krankenkasse nach dem Zusatzbeitrag für dein Konto. Und achte auf Briefe deines Stromanbieters zu Preisänderungen.",
  [KA("DREI DINGE ZUM PRÜFEN",["Gehaltszettel: neuer Mindestlohn","Krankenkasse: dein Zusatzbeitrag","Stromanbieter: Preisänderungen"])])
b(3,"Noch ein Hinweis zu meinen Quellen. Ich habe Angaben der Bundesregierung, der Deutschen Rentenversicherung, des Bundestags, von Krankenkassen und Verbänden und von Nachrichtenportalen verglichen. Wo es nur eine Quelle gibt, steht das dabei. Alle Links stehen in der Beschreibung. Das hier bleibt eine Information und ersetzt keine Beratung.",
  [ZI("Wo es nur eine Quelle gibt, steht das dabei.","Quelle")])
b(3,"Welche dieser Änderungen betrifft dich am meisten? Schreib es in die Kommentare. Und wenn du bei einer Zahl eine andere Quelle hast, schreib sie dazu, ich prüfe sie. Abonniere den Kanal, damit du die nächsten Zahlen nicht verpasst.",
  [{"type":"frage","text":"WELCHE ÄNDERUNG TRIFFT DICH?","options":["LOHN","TICKET","KRANKENKASSE","STEUERN"]}])

D={"id":"E006","topic":"Das ändert sich 2027: Mindestlohn, Deutschlandticket, Sozialabgaben, Steuern, Energie (Stand 30.11.2026)","hook_type":"Kinetic-Doku Alltag","group":"lang-kin","theme":"sunset","music":"wissen","hl":"\\d|euro|prozent",
 "tts":"piper","gueltig_bis":"2027-01-31",
 "title_youtube":"Das ändert sich 2027: Mindestlohn, Deutschlandticket, Steuern und mehr (alle Zahlen)",
 "text_youtube":"Was ändert sich am 1. Januar 2027 bei deinem Geld? Dieses Video ordnet die Änderungen ein: Mindestlohn 14,60 Euro, Deutschlandticket 66,80 Euro, Beitragsbemessungsgrenzen und Zusatzbeitrag, geplante Steuerreform (Kindergeld, Grundfreibetrag), CO2-Preis und Strom. Bei jeder Zahl steht, ob sie beschlossen oder nur geplant ist (Stand 30.11.2026). Information, keine Steuer- oder Rechtsberatung.\n\n{KAPITEL}\n\nQuellen: ZDFheute, Ärzteblatt (Mindestlohnkommission), Bayerisches Staatsministerium (Deutschlandticket), Bundesregierung und Deutsche Rentenversicherung (Rechengrößen 2027, Rentenanpassung 2026), AOK (Schätzerkreis), Bundesregierung und Finanztip (Einkommensteuerreform), Bundestag (CO2-Preis), PwC und vzbv (Strom).\n\nWelche Änderung betrifft dich am meisten? Schreib es in die Kommentare.\n\nStimme und Grafiken mit KI erstellt. Recherche und Skript: eigene Zusammenstellung aus den genannten Quellen.\n\n#2027 #geld #mindestlohn #deutschlandticket #steuern",
 "sources":["https://www.zdfheute.de/politik/deutschland/mindestlohn-komission-deutschland-beschluss-100.html","https://www.aerzteblatt.de/news/mindestlohnkommission-schlagt-1460-euro-ab-dem-jahr-2027-vor-a17c5e93-1f02-409e-8d46-23398d55387d","https://www.stmb.bayern.de/med/pressemitteilungen/pressearchiv/2026/115/index.php","https://www.zdfheute.de/politik/deutschland/deutschlandticket-preis-2027-regionalverkehr-nahverkehr-100.html","https://www.bundesregierung.de/breg-de/aktuelles/beitragsbemessungsgrenzen-2027-2454638","https://www.deutsche-rentenversicherung.de/DRV/DE/Ueber-uns-und-Presse/Presse/Meldungen/2026/260922-sv-rechengroessen-vo-2027","https://www.deutsche-rentenversicherung.de/DRV/DE/Ueber-uns-und-Presse/Presse/Meldungen/2026/260305-rentenanpassung-2026","https://www.aok.de/pp/gg/update/gkv-schaetzerkreis-2026/","https://www.bundesregierung.de/breg-de/schwerpunkte/deutsche-einheit/einkommensteuerreform-2027-2451192","https://www.finanztip.de/daily/steuerreform-so-gut-wie-durch-das-erwartet-dich-2027-bei-deinen-abgaben/","https://www.bundestag.de/dokumente/textarchiv/2026/kw39-de-brennstoffemissionshandelsgesetz-1211312","https://blogs.pwc.de/de/steuern-und-recht/article/256630/bundeskabinett-bundeszuschuss-fuer-niedrigere-stromkosten/"],
 "thumb":{"title":"Das ändert sich","sub":"bei deinem Geld ab Januar","big":"2027"},"blocks":B}
json.dump(D,open('/home/user/yt-tk/content_kin/E006.json','w'),ensure_ascii=False,indent=1)
words=sum(len(x['text'].split()) for x in B)
print('Blöcke',len(B),'Wörter',words,[sum(len(x['text']) for x in B if x['part']==p) for p in (1,2,3)])
