# OTUND : dossier de révision

- **Rédaction :** les 250 questions et les notes d'étude ont été rédigées par Claude, un assistant d'intelligence artificielle. Elles s'appuient sur le Guide d'apprentissage OTUND (éléments de qualification 1 à 9), sur la fiche Québec.ca du certificat et sur les chiffres confirmés dans `AUTHORING-BRIEF.md`. Cette attribution concerne la rédaction initiale. Les énoncés ont été écrits de nouveau plutôt que repris de la banque OTUFD.
- **Répartition :** les modules suivent les pourcentages publiés par le Ministère pour l'examen OTUND (voir `MODULES.md`).
- **Vérifications déterministes :** `node scripts/qc-bank.mjs lint|build|check otund` réussit. Les réponses numériques sont recalculées par le constructeur, et les doublons, l'équilibre des longueurs, les mots-indices et la position des bonnes réponses sont contrôlés.
- **Limites :** aucune révision par un opérateur titulaire du certificat n'est revendiquée. Les valeurs des calculs sont des hypothèses d'exercice, non des normes. Les doses de désinfection des réservoirs et des conduites ne sont pas présentées comme des exigences réglementaires.
- **Statut lors de la rédaction initiale :** banque candidate, non importée et non activée.

## Révision ciblée du 27 décembre 2026

L'exercice de dilution précise les deux concentrations et le volume final. La règle de compétence vise le suivi de routine par le personnel municipal, distinct des travaux de distribution sous supervision. La hauteur fournie par la pompe suppose des prises à même altitude et des vitesses égales.

La [fiche du Ministère](https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/traitement-eau-souterraine-sans-filtration-reseau-distribution) indique de 40 à 50 questions, une durée de trois heures et une note de passage de 60 %.

Références consultées pour les corrections applicables : [RQEP](https://www.legisquebec.gouv.qc.ca/fr/document/rc/Q-2,%20r.%2040), notamment les articles 3, 11, 12, 27, 28, 36, 39, 39.1, 40 et 44 et les annexes 1 et 4. Voir aussi le [guide d'interprétation, octobre 2026, article 44](https://cdn-contenu.quebec.ca/cdn-contenu/environnement/eau-potable/qualite-eau-potable/guide-interpretation-reglement-qualite-eau-potable.pdf#page=86). Hydraulique : [USBR, bilan d'énergie](https://www.usbr.gov/tsc/techreferences/mands/wmm/chap02_10.html).

Codex a vérifié les signalements et les cas apparentés, puis exécuté les contrôles de source, de génération et de cohérence sur les 250 questions. Un recalcul décimal indépendant des 75 expressions a confirmé les réponses numériques arrondies. Il vérifie l'arithmétique, sans valider chaque hypothèse métier. Cette revue assistée par IA ne vaut ni validation professionnelle exhaustive ni preuve de mise en ligne.

Version `2026-12-27-otund-v2-250-candidate` · SHA-256 du fichier de questions `5fae1dd1ddaffbd34a9ecf7d3f5dc7f799dc99afa8a8e0c34f55cc05e89c11ee`.
