# Karte von Holzkirchen

Die Karte auf der Website (website/img/karte-holzkirchen*.svg) wird aus OpenStreetMap-Daten erzeugt
und als eigene Datei ausgeliefert. Besucher laden nichts von fremden Servern.

1. Daten holen: curl --data-urlencode data@q.txt https://overpass.kumi.systems/api/interpreter -o osm.json
2. Logo als data-URI in logo.uri speichern
3. python3 render.py osm.json karte.svg desktop "$(cat logo.uri)"   (bzw. mobile)

chips.json legt die Richtungsschilder fest. Kartendaten (c) OpenStreetMap-Mitwirkende (ODbL).
