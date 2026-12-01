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
FR=lambda t,o:{"type":"frage","text":t,"options":o}

# ---- Teil 1
b(1,"Du hast sie bestimmt schon gehört: Wir nutzen nur zehn Prozent unseres Gehirns. Über den Kopf geht die meiste Wärme verloren. Fingerknacken macht Arthrose. In diesem Video prüfe ich sieben solcher Alltagsmythen und sage bei jedem, was die Quellen belegen. Am Ende fasse ich zusammen, bei welchem Mythos du am häufigsten falsch lagst.",
  [H("7 MYTHEN IM FAKTENCHECK","🔍","MYTHEN"),H("WAS STIMMT WIRKLICH?","❓","WIRKLICH")],"Einleitung")
b(1,"Das sind die sieben Mythen in der Reihenfolge des Videos: Erstens die zehn Prozent Gehirn, zweitens die Wärme über den Kopf, drittens das Fingerknacken, viertens die Rasur, fünftens der Blitz, sechstens die zwei Liter Wasser und siebtens der Zucker. Schreib dir ruhig auf, wo du sicher bist, und vergleiche am Ende.",
  [KA("DIE SIEBEN MYTHEN",["1 Gehirn und 2 Kopfwärme","3 Fingerknacken und 4 Rasur","5 Blitz und 6 Wasser","7 Zucker"])])
b(1,"Drei Regeln dafür. Erstens: Ich nenne bei jeder Aussage die Quelle. Zweitens: Wo es nur eine kleine Studie gibt, sage ich es. Drittens: Wo mir eine Zahl fehlt, rate ich nicht. Alles hier ist allgemeine Information und keine ärztliche Beratung.",
  [KA("MEINE REGELN",["Quelle bei jeder Aussage","Kleine Studie = kleine Studie","Fehlt eine Zahl, rate ich nicht"])])
b(1,"Mythos eins: Wir nutzen nur zehn Prozent unseres Gehirns. Die Universität Basel schreibt in ihrem Faktencheck, die Behauptung sei wissenschaftlich widerlegt. Bildgebende Verfahren wie die funktionelle Magnetresonanztomografie zeigen, dass selbst bei einfachen Tätigkeiten oder im Schlaf fast alle Bereiche des Gehirns aktiv sind.",
  [K(1,"Zehn Prozent Gehirn"),Z(10,"10","% GEHIRN – MYTHOS","Universität Basel: wissenschaftlich widerlegt")],"Zehn Prozent Gehirn")
b(1,"Woher kommt die Zahl? Der Psychologe William James schrieb um neunzehnhundertacht, dass Menschen nur einen Bruchteil ihrer geistigen Ressourcen nutzen. Eine Prozentzahl nannte er nie. Die zehn Prozent wurden ihm später angedichtet. Dass Einstein das gesagt haben soll, ist laut Mimikama nicht belegt.",
  [ZE("WOHER DIE ZAHL KOMMT",[("1908","James: nur ein Bruchteil"),("Später","10 % dazugedichtet"),("Einstein","Zitat nicht belegt")],1)])
b(1,"Dazu kommt ein Energieargument. Das Gehirn braucht etwa ein Fünftel des gesamten Energiebedarfs des Körpers. Wäre ein Großteil nutzlos, hätte die Evolution diese Verschwendung längst abgestellt. Spektrum weist außerdem darauf hin, dass unklar ist, worauf sich die Zehn-Prozent-These überhaupt bezieht: Nervenzellen, Areale oder Gedächtnis.",
  [Z(20,"1/5","DES ENERGIEBEDARFS","Gehirn, etwa ein Fünftel (Uni Basel, web.de)"),H("URTEIL: MYTHOS","❌","MYTHOS")])
b(1,"Warum hält sich der Mythos so hartnäckig? Eine runde Zahl ist leicht zu merken, und der Gedanke, dass in uns noch viel Potenzial schlummert, ist verlockend. Bessere Leistung entsteht aber nicht dadurch, dass du angeblich ungenutzte Teile einschaltest. Sie entsteht durch Übung, Schlaf und Training der Bereiche, die du ohnehin nutzt.",
  [H("WARUM HÄLT DER MYTHOS?","🤔","MYTHOS"),KA("DIE VERLOCKUNG",["Runde Zahl, leicht zu merken","Versprechen von Potenzial","Echte Wirkung: Übung und Schlaf"])])
b(1,"Mythos zwei: Über den Kopf geht die meiste Körperwärme verloren. Die Zahl stammt laut Abendzeitung aus einem alten Handbuch der US-Armee, das vierzig Prozent nannte. Zwei britische Forscher erklärten diese Zahl im British Medical Journal für falsch.",
  [K(2,"Wärme über den Kopf"),Z(40,"40","% – ARMEE-HANDBUCH","Behauptung, laut BMJ-Autoren falsch (Abendzeitung)")],"Wärme über den Kopf")
b(1,"Vermutlich geht der Irrtum auf Versuche aus den Fünfzigerjahren zurück. Die Probanden waren warm eingepackt, nur der Kopf war frei. Dann verliert natürlich der Kopf die meiste Wärme. Eine Studie von zweitausendsechs kam laut Live Science zu dem Ergebnis, dass der Kopf rund sieben Prozent der Körperoberfläche ausmacht und der Wärmeverlust ungefähr dazu passt.",
  [BA("KÖRPEROBERFLÄCHE (%)",[("Kopf",7,"7"),("Rest",93,"93")]),H("MÜTZE HILFT TROTZDEM","🧢","MÜTZE")])
b(1,"Die Einordnung: Der Kopf verliert nicht überproportional viel Wärme, sondern so viel wie jede andere unbedeckte Stelle. Eine Mütze hilft trotzdem, weil Kopf und Gesicht im Winter oft die einzigen freien Stellen sind. Auch die Wärmebildbilder täuschen, auf denen der Kopf besonders hell leuchtet.",
  [H("URTEIL: HALB MYTHOS","🟡","MYTHOS")])
# ---- Teil 2
b(1,"Was daraus folgt: Entscheidend ist nicht die Körperstelle, sondern wie viel Haut unbedeckt ist. Eine Mütze schützt also nicht deshalb besonders gut, weil der Kopf ein Sonderfall wäre, sondern weil sie eine große freie Fläche abdeckt. Handschuhe oder ein Schal helfen aus demselben Grund.",
  [ZI("Nicht die Körperstelle zählt, sondern die unbedeckte Fläche.","unbedeckte")])
b(2,"Mythos drei: Fingerknacken macht Arthrose. Mehrere Ratgeberseiten fassen den Stand so zusammen, dass sich die Annahme mit den bisherigen Studien nicht bestätigen lässt. Ein Arzt hat laut einem Bericht von neunzehnhundertachtundneunzig fünfzig Jahre lang eine Hand mindestens zweimal täglich geknackt, und keine seiner Hände hatte Arthrose.",
  [K(3,"Fingerknacken"),ZE("SELBSTVERSUCH",[("50 Jahre","eine Hand, 2 mal täglich"),("Ergebnis","keine Arthrose, beide Hände")],1)],"Fingerknacken")
b(2,"Correctiv ordnet das ein: Ein einzelner Teilnehmer ist nicht repräsentativ. Eine Studie von zweitausendelf mit zweihundertfünfzehn Personen fand Arthrose bei achtzehn Komma eins Prozent der Knacker und bei einundzwanzig Komma fünf Prozent derer, die nicht knackten. Einen Beleg für einen Schaden liefert das nicht.",
  [BA("ARTHROSE IN DER STUDIE (%)",[("Knacker",18.1,"18,1"),("Nicht-Knacker",21.5,"21,5")]),H("N = 215 PERSONEN","👥","215")])
b(2,"Ganz ohne Haken ist es nicht. Wer kräftig und sehr oft knackt, dehnt Gelenk und Bänder, und das kann sie auf Dauer lockern. Tut das Knacken weh, sollte ein Arzt nachsehen. Ein bewiesener Nutzen existiert laut Correctiv auch nicht.",
  [KA("DER HAKEN",["Kräftig und oft: Bänder belastet","Schmerz: zum Arzt","Nutzen: nicht belegt"]),H("URTEIL: MEIST MYTHOS","🟢","MYTHOS")])
b(2,"Zur Beweglichkeit: Einige Studien fanden bei Knackern eine leicht erhöhte Beweglichkeit der Finger. Correctiv betont aber, dass dadurch kein medizinischer Nutzen bewiesen ist. Wer knackt, tut sich damit also weder etwas Gutes noch, soweit die Studien reichen, etwas Schlimmes.",
  [VS("FINGERKNACKEN",("Nutzen","?","nicht bewiesen"),("Schaden","?","nicht belegt"),"a")])
b(2,"Kurzer Zwischenstand nach drei Mythen: Die zehn Prozent sind eindeutig falsch. Beim Kopf stimmt die Zahl nicht, aber die Mütze bleibt sinnvoll. Und Fingerknacken ist nach der Studienlage meist harmlos. Jetzt wird es noch eindeutiger, denn bei den nächsten Mythen gibt es sogar historische Versuche.",
  [KA("ZWISCHENSTAND",["Gehirn: Mythos","Kopf: halb Mythos","Fingerknacken: meist harmlos"]),H("WEITER: MYTHOS 4","▶","MYTHOS")])
b(2,"Mythos vier: Haare wachsen nach dem Rasieren dicker und schneller nach. Schon neunzehnhundertachtundzwanzig nahmen vier Männer an einer Studie der Anthropologin Mildred Trotter teil. Ergebnis: kein Hinweis, dass der Bartwuchs mit jeder Rasur stärker wird.",
  [K(4,"Rasur"),H("1928: VIER MÄNNER","📜","1928")],"Rasur")
b(2,"Eine Studie von neunzehnhundertsiebzig mit fünf Probanden, die jeweils ein Bein rasierten, kam zum gleichen Ergebnis: Rasierte Haare wachsen wie unrasierte. Beide Studien sind klein und alt, aber die Befunde passen zusammen.",
  [ZE("ZWEI KLEINE STUDIEN",[("1928","4 Männer: kein Effekt"),("1970","5 Probanden: kein Effekt")],1)])
b(2,"Warum glauben es trotzdem so viele? Nachwachsende Stoppeln wirken dicker, weil Körperhaare an der Wurzel breiter sind als an der Spitze. Die Spitze wird beim Rasieren abgeschnitten, und die Stoppel hat keine feine Spitze mehr. Dazu hellt Sonnenlicht ungeschnittene Haare auf, so wirken sie weicher.",
  [KA("WARUM ES SO WIRKT",["Wurzel breiter als Spitze","Stoppeln ohne feine Spitze","Sonne hellt lange Haare auf"]),H("URTEIL: MYTHOS","❌","MYTHOS")])
b(2,"Das Ergebnis ist deutlich: Weder schneller noch dichter wachsen die Haare nach dem Rasieren, und einzelne Haare werden auch nicht dicker. Wer auf Stoppeln achtet, sieht nur die dicke Wurzelseite des abgeschnittenen Haars. Das Gefühl täuscht, die Messung nicht.",
  [KA("NACH DER RASUR",["Nicht schneller","Nicht dichter","Nicht dicker"])])
b(2,"Mythos fünf: Der Blitz schlägt nie zweimal an derselben Stelle ein. Wissenschaft.de berichtet über eine Studie von William Valine und Philip Krider von der University of Arizona. Von dreihundertsechsundachtzig beobachteten Blitzen schlugen einhundertsechsunddreißig an mehr als einer Stelle am Boden ein.",
  [K(5,"Blitz"),Z(136,"136","VON 386 BLITZEN","trafen mehrere Stellen (Valine und Krider, über wissenschaft.de)")],"Blitz")
b(2,"Rechnen wir das nach: Einhundertsechsunddreißig von dreihundertsechsundachtzig Blitzen sind rund fünfunddreißig Prozent, also gut ein Drittel. Das ist meine eigene Rechnung aus den Zahlen der Studie. Wer behauptet, ein Blitz schlage nie zweimal ein, übersieht also eine ganze Menge Blitze.",
  [Z(35,"35","% TRAFEN MEHRERE STELLEN","Eigene Rechnung: 136 von 386")])
b(2,"Der zweite Einschlag nimmt dabei oft einen anderen Weg, der dritte und vierte folgen häufig dem zweiten. Und das Empire State Building wird laut dem Wetterportal donnerwetter.de rund fünfundzwanzig Mal pro Jahr getroffen. Diese Zahl stammt nur aus dieser einen Quelle, eine Originalstudie dazu habe ich nicht gefunden.",
  [Z(25,"25","BLITZE PRO JAHR","Empire State Building (donnerwetter.de, eine Quelle)"),H("URTEIL: MYTHOS","❌","MYTHOS")])
b(2,"Mythos sechs: Man muss zwei Liter Wasser am Tag trinken. Die Regel stammt laut t3n aus einer Ernährungsrichtlinie in den USA. Ein Nierenspezialist suchte nach Studien dazu und fand keinen wissenschaftlichen Beweis. Die Deutsche Gesellschaft für Ernährung empfiehlt mindestens eineinhalb Liter am Tag.",
  [K(6,"Zwei Liter Wasser"),Z(1.5,"1,5","LITER PRO TAG MINDESTENS","Empfehlung der DGE (Tagesspiegel, t3n)",1)],"Zwei Liter Wasser")
# ---- Teil 3
b(3,"Je nach Alter nennt DocCheck zwischen zwölfhundert und fünfzehnhundert Millilitern. Dein Bedarf hängt von Körpergröße, Bewegung und Temperatur ab. Wenig aktive Frauen kommen laut t3n mit eins Komma drei Litern gut aus. Und Kaffee und ungesüßter Tee zählen mit.",
  [KA("DEIN BEDARF HÄNGT AB VON",["Körpergröße","Bewegung","Temperatur"]),H("KAFFEE UND TEE ZÄHLEN MIT","☕","KAFFEE")])
b(3,"Eine Ausnahme sind ältere Menschen, denn bei ihnen funktioniert das Durstgefühl oft nicht zuverlässig. Wer glaubt, zu wenig getrunken zu haben, sollte das nicht auf einen Schlag ausgleichen. Zu viel auf einmal ist nicht harmlos. Das Urteil: Die Zwei-Liter-Regel ist nicht belegt, aber ein Mindestmaß gibt es.",
  [H("URTEIL: NICHT BELEGT","🟡","BELEGT")])
b(3,"Zwischenstand nach sechs Mythen: Vier davon sind eindeutig widerlegt oder nicht belegt, beim Kopf stimmt nur ein Teil, und beim Fingerknacken sprechen die Studien eher für Entwarnung. Zum Schluss kommt ein Mythos, der viele Eltern betrifft und an dem besonders viel Forschung hängt.",
  [KA("ZWISCHENSTAND",["Eindeutig: Gehirn, Rasur, Blitz","Nicht belegt: zwei Liter","Teilweise: Kopf, Fingerknacken"]),H("LETZTER MYTHOS: ZUCKER","🍭","ZUCKER")])
b(3,"Mythos sieben: Zucker macht Kinder hyperaktiv. Eine Übersichtsarbeit von neunzehnhundertsechsundneunzig wertete zwölf Studien aus und fand keinen Hinweis darauf. Das galt für Kinder mit und ohne ADHS.",
  [K(7,"Zucker und Hyperaktivität"),Z(12,"12","STUDIEN IM ÜBERBLICK (1996)","„Hyperactivity: is candy causal?“")],"Zucker und Hyperaktivität")
b(3,"Eine spätere Auswertung von einunddreißig Studien mit eintausendzweihundertneunundfünfzig Teilnehmern fand laut Ökotest praktisch keinen positiven Effekt von Zucker auf die Stimmung. Im Gegenteil: Die Teilnehmer waren in der ersten halben Stunde müder und in der ersten Stunde weniger aufmerksam als mit einem Scheinpräparat.",
  [Z(31,"31","STUDIEN, 1.259 TEILNEHMER","Auswertung zu Stimmung (Ökotest)"),H("MÜDER, NICHT WILDER","😴","MÜDER")])
b(3,"Der Mythos stammt aus den Siebzigerjahren und geht vermutlich auf einen kalifornischen Arzt zurück. Seine Theorie drehte sich aber um Zusatzstoffe wie künstliche Aromen und Farbstoffe, nicht um Zucker. Eine weitere Studie deutet darauf hin, dass künstliche Farbstoffe mit mehr Hyperaktivität zusammenhängen könnten. Hier ist die Lage weniger klar.",
  [KA("DIE THEORIE HIESS: ZUSATZSTOFFE",["Künstliche Aromen","Farbstoffe","Nicht: Zucker"])])
b(3,"Beachte die Entwicklung der Daten: Neunzehnhundertsechsundneunzig waren es zwölf Studien, später dann einunddreißig. Die Datenlage wurde also breiter, und das Ergebnis blieb gleich. Genau so sieht ein stabiler Befund aus. Bei den Zusatzstoffen ist die Lage weniger klar.",
  [VS("ZUCKER-STUDIEN",("1996",12,"12 Studien"),("später",31,"31 Studien"),"b")])
b(3,"Gesund ist viel Zucker trotzdem nicht. Die Risiken sind Übergewicht, Typ-zwei-Diabetes und Karies. Das Urteil: Zucker allein macht Kinder nicht hyperaktiv, bei Zusatzstoffen ist die Lage weniger klar.",
  [KA("ABER: RISIKEN VON ZUVIEL ZUCKER",["Übergewicht","Typ-2-Diabetes","Karies"]),H("URTEIL: MYTHOS","❌","MYTHOS")])
b(3,"Fassen wir zusammen. Eindeutig Mythos sind die zehn Prozent Gehirn, das Rasieren, der Blitz und der Zucker. Beim Kopf stimmt etwas, aber nicht das, was alle sagen. Fingerknacken ist nach der Studienlage meist harmlos, und bei den zwei Litern Wasser fehlt der Beleg.",
  [K(8,"Zusammenfassung"),KA("DAS URTEIL IM ÜBERBLICK",["Eindeutig Mythos: Gehirn, Rasur, Blitz, Zucker","Teilweise: Kopf, Fingerknacken","Nicht belegt: zwei Liter Wasser"])],"Zusammenfassung")
b(3,"Was bleibt? Ein paar einfache Gewohnheiten: Trink, wenn du Durst hast, und achte bei Hitze mehr darauf. Zieh im Winter eine Mütze an, weil sie hilft. Knacke nicht schmerzhaft. Und glaub nicht jeder Zahl, die ohne Quelle auftaucht, auch nicht den zehn Prozent.",
  [KA("WAS DU MITNEHMEN KANNST",["Trinken bei Durst","Mütze im Winter","Nicht schmerzhaft knacken","Zahlen ohne Quelle prüfen"])])
b(3,"Und noch ein Gedanke: Auch ein Faktencheck ist kein letztes Wort. Studien können neue Ergebnisse bringen, und was heute als Stand der Forschung gilt, kann sich ändern. Deshalb stehen bei jedem Mythos die Quelle und, wo nötig, der Zusatz kleine Studie dabei. So kannst du selbst nachlesen und dir ein Urteil bilden.",
  [H("KEIN LETZTES WORT","📚","WORT")])
b(3,"Noch ein Hinweis zu meinen Quellen. Ich habe Faktenchecks von Universitäten, Verbraucherzentren, Fachportalen und Nachrichtenseiten verglichen. Wo es nur eine Quelle oder eine kleine Studie gibt, steht das dabei. Alle Links stehen in der Beschreibung, und das hier bleibt eine allgemeine Information.",
  [ZI("Wo es nur eine Quelle gibt, steht das dabei.","Quelle")])
b(3,"Welcher Mythos hat dich am meisten überrascht? Schreib es in die Kommentare. Und wenn du noch einen Mythos hast, den ich prüfen soll, schreib ihn dazu. Abonniere den Kanal, damit du den nächsten Faktencheck nicht verpasst.",
  [FR("WELCHER MYTHOS ÜBERRASCHT DICH?",["GEHIRN","KOPF","FINGER","BLITZ"])])

D={"id":"E007","topic":"7 Alltagsmythen im Faktencheck: Gehirn, Kopfwärme, Fingerknacken, Rasur, Blitz, Wasser, Zucker (Stand 1.12.2026)","hook_type":"Kinetic-Doku Mythen","group":"lang-kin","theme":"toxic","music":"wissen","hl":"mythos|prozent|\\d",
 "tts":"piper","gueltig_bis":"2027-12-31",
 "title_youtube":"7 Alltagsmythen im Faktencheck: Was Studien wirklich sagen (Gehirn, Blitz, Wasser, Zucker)",
 "text_youtube":"Nutzen wir nur 10 Prozent des Gehirns? Geht über den Kopf die meiste Wärme verloren? Macht Fingerknacken Arthrose? Dieses Video prüft sieben Alltagsmythen mit Studien und Quellen und sagt bei jedem, was belegt ist, wo nur eine kleine Studie vorliegt und was offen bleibt. Allgemeine Information, keine ärztliche Beratung (Stand 1.12.2026).\n\n{KAPITEL}\n\nQuellen: Universität Basel, web.de, Mimikama, Spektrum (Zehn-Prozent-Mythos), Abendzeitung und Live Science (Körperwärme), Correctiv, aponet und infranken (Fingerknacken), Spektrum, infranken und Scientific American (Rasur), wissenschaft.de und donnerwetter.de (Blitz), t3n, Tagesspiegel und DocCheck (Wasser), Ökotest, Barmer und Spektrum (Zucker).\n\nWelcher Mythos hat dich am meisten überrascht? Schreib es in die Kommentare.\n\nStimme und Grafiken mit KI erstellt. Recherche und Skript: eigene Zusammenstellung aus den genannten Quellen.\n\n#mythen #faktencheck #wissen #gesundheit #studien",
 "sources":["https://www.unibas.ch/de/Aktuell/Uni-Nova/Uni-Nova-148/Uni-Nova-148-Faktencheck-Nutzen-wir-nur-10-Prozent-Gehirn-Hirnforschung.html","https://web.de/magazine/wissen/psychologie/prozent-mythos-bruchteil-gehirns-32616806","https://www.mimikama.org/?p=177586","https://www.spektrum.de/magazin/warum-wir-mit-dem-ganzen-hirn-denken/1635802","https://www.abendzeitung-muenchen.de/panorama/zerstoerte-mythen-art-88354","https://www.livescience.com/34411-body-heat-loss-head.html","https://correctiv.org/faktencheck/2025/12/08/geruechtekiller-8-ist-es-schaedlich-mit-den-fingerknoecheln-zu-knacken/","https://www.aponet.de/artikel/fingerknacken-ist-das-schaedlich-fuer-die-gelenke-33971","https://www.spektrum.de/frage/wachsen-haare-nach-dem-rasieren-schneller/1327360","https://www.scientificamerican.com/article/fact-or-fiction-if-you-shave-or-wax-your-hair-will-come-back-thicker/","https://wissenschaft.de/artikel/blitze-schlagen-oft-an-zwei-stellen-gleichzeitig-ein","https://www.donnerwetter.de/wetter-aktuell/schlaegt-der-blitz-mehrmals-in-der-naehe-ein_cid_31948.html","https://t3n.de/news/2-liter-trinken-1695199/","https://www.tagesspiegel.de/gesundheit/uber-den-durst-trinken-1210306.html","https://www.oekotest.de/essen-trinken/Irrtum-Zucker-macht-nicht-gluecklich_600909_1.html","https://www.barmer.de/presse/presseinformationen/newsletter-gesundheit-im-blick/koennen-kinder-wirklich-einen-zuckerschock-bekommen-1288074"],
 "thumb":{"title":"7 Mythen","sub":"im Faktencheck","big":"7"},"blocks":B}
json.dump(D,open('/home/user/yt-tk/content_kin/E007.json','w'),ensure_ascii=False,indent=1)
words=sum(len(x['text'].split()) for x in B)
print('Blöcke',len(B),'Wörter',words,[sum(len(x['text']) for x in B if x['part']==p) for p in (1,2,3)])
