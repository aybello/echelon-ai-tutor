# OST : dossier de révision

- **Rédaction :** les 250 questions et les notes d'étude ont été rédigées par Claude, un assistant d'intelligence artificielle. Elles s'appuient sur le Guide d'apprentissage OST (éléments de qualification 1 à 13), sur la fiche Québec.ca du certificat et sur les chiffres confirmés dans `AUTHORING-BRIEF.md`. Cette attribution concerne la rédaction initiale.
- **Répartition :** les modules suivent les pourcentages publiés par le Ministère pour l'examen OST (voir `MODULES.md`).
- **Vérifications déterministes :** `node scripts/qc-bank.mjs lint|build|check ost` réussit. Les réponses numériques sont recalculées par le constructeur, et les doublons, l'équilibre des longueurs, les mots-indices et la position des bonnes réponses sont contrôlés.
- **Limites :** aucune révision par un opérateur titulaire du certificat n'est revendiquée. Les valeurs des calculs sont des hypothèses d'exercice, non des normes. Les doses de désinfection des réservoirs et des conduites ne sont pas présentées comme des exigences réglementaires.
- **Statut lors de la rédaction initiale :** banque candidate, non importée et non activée.

## Révision ciblée du 27 décembre 2026

Le cas de 120 000 personnes demande de calculer le déficit d'échantillons et se distingue de celui de 54 000 personnes. Les notes précisent le cas des extrémités de réseau. Une pression manométrique négative dans le filtre se distingue de la perte de charge.

La [fiche du Ministère](https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/traitement-complet-eau-surface) indique de 45 à 55 questions, une durée de trois heures et une note de passage de 60 %.

Références consultées pour les corrections applicables : [RQEP](https://www.legisquebec.gouv.qc.ca/fr/document/rc/Q-2,%20r.%2040), notamment les articles 3, 11, 12, 27, 28, 36, 39, 39.1, 40 et 44 et les annexes 1 et 4. Hydraulique : [USBR, bilan d'énergie](https://www.usbr.gov/tsc/techreferences/mands/wmm/chap02_10.html). Filtration : [EPA, pression sous-atmosphérique et air dans le média](https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=940087J2.TXT).

Codex a vérifié les signalements et les cas apparentés, puis exécuté les contrôles de source, de génération et de cohérence sur les 250 questions. Un recalcul décimal indépendant des 75 expressions a confirmé les réponses numériques arrondies. Il vérifie l'arithmétique, sans valider chaque hypothèse métier. Cette revue assistée par IA ne vaut ni validation professionnelle exhaustive ni preuve de mise en ligne.

Version `2026-12-27-ost-v2-250-candidate` · SHA-256 du fichier de questions `7e7e7d93d5c9c1a1629724cb932f3bcd9fe1e2e9c21e07e01ef4e1f34cfc1e96`.
